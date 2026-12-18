import Combine
import SwiftUI
import UIKit

final class GlobalV11Session: ObservableObject {
    @Published var screenId: String
    var preview: Bool
    @Published var email = ""
    @Published var password = ""
    @Published var name = ""
    @Published var confirm = ""
    @Published var consent = false
    @Published var inviteCode = ""
    @Published var guestName = ""
    @Published var guestFood = ""
    @Published var guestAnswer = "Coming"
    @Published var onStep = 0
    @Published var setupStep = 0
    @Published var setupName = ""
    @Published var setupPeople = ""
    @Published var setupBudget = ""
    @Published var lastTemplate = "trip"
    @Published var draftSaved = false
    @Published var country = "India"
    @Published var currency = "INR"
    @Published var timezone = "Asia/Kolkata"
    @Published var language = "English"
    @Published var startContext = "Group"
    @Published var notifications = true
    @Published var biometric = false
    @Published var pinPref = false
    @Published var hideBalances = false
    @Published var large = false
    @Published var motion = false
    @Published var contrast = false
    @Published var personalReminders = true
    @Published var groupUpdates = true
    @Published var businessAlerts = true
    @Published var quietHours = false
    @Published var analytics = false
    @Published var progress = 0.0
    @Published var pin = ""
    @Published var createdName: String?
    @Published var createdTemplate: String?
    @Published var localRecords: [(String, String)] = []
    @Published var toast: GlobalV11ToastSpec?
    @Published var sheetTitle: String?
    @Published var sheetKind: String?
    @Published var recordDesc = ""
    @Published var recordAmount = ""
    @Published var bannerReset = 0
    var history: [String] = []

    init(screenId: String, preview: Bool) {
        self.screenId = screenId
        self.preview = preview
    }
}

struct GlobalV11Host: View {
    let initialId: String
    var preview: Bool
    var onClose: (() -> Void)? = nil
    var productionEmail: String = ""
    var productionPassword: String = ""
    var productionName: String = ""
    var productionPin: String = ""
    var productionError: String? = nil
    var onEmail: (String) -> Void = { _ in }
    var onPassword: (String) -> Void = { _ in }
    var onEmailSignIn: () -> Void = {}
    var onGoogle: () -> Void = {}
    var onApple: () -> Void = {}
    var onSignUp: (String, String, String) -> Void = { _, _, _ in }
    var onSendReset: (String) -> Void = { _ in }
    var onConfirmPassword: (String) -> Void = { _ in }
    var onUnlockPin: (String) -> Void = { _ in }
    var biometricAvailable: Bool = false
    var onFinishedSetup: ((String) -> Void)? = nil
    var onSignOut: (() -> Void)? = nil
    var onContextSwitch: ((String) -> Void)? = nil
    var settingsName: String = ""
    var settingsEmail: String = ""
    var hidesGroupBottomNav: Bool = false
    var sharedSession: GlobalV11Session? = nil

    @StateObject private var ownedSession: GlobalV11Session

    init(
        initialId: String,
        preview: Bool,
        onClose: (() -> Void)? = nil,
        productionEmail: String = "",
        productionPassword: String = "",
        productionName: String = "",
        productionPin: String = "",
        productionError: String? = nil,
        onEmail: @escaping (String) -> Void = { _ in },
        onPassword: @escaping (String) -> Void = { _ in },
        onEmailSignIn: @escaping () -> Void = {},
        onGoogle: @escaping () -> Void = {},
        onApple: @escaping () -> Void = {},
        onSignUp: @escaping (String, String, String) -> Void = { _, _, _ in },
        onSendReset: @escaping (String) -> Void = { _ in },
        onConfirmPassword: @escaping (String) -> Void = { _ in },
        onUnlockPin: @escaping (String) -> Void = { _ in },
        biometricAvailable: Bool = false,
        onFinishedSetup: ((String) -> Void)? = nil,
        onSignOut: (() -> Void)? = nil,
        onContextSwitch: ((String) -> Void)? = nil,
        settingsName: String = "",
        settingsEmail: String = "",
        hidesGroupBottomNav: Bool = false,
        sharedSession: GlobalV11Session? = nil
    ) {
        self.initialId = initialId
        self.preview = preview
        self.onClose = onClose
        self.productionEmail = productionEmail
        self.productionPassword = productionPassword
        self.productionName = productionName
        self.productionPin = productionPin
        self.productionError = productionError
        self.onEmail = onEmail
        self.onPassword = onPassword
        self.onEmailSignIn = onEmailSignIn
        self.onGoogle = onGoogle
        self.onApple = onApple
        self.onSignUp = onSignUp
        self.onSendReset = onSendReset
        self.onConfirmPassword = onConfirmPassword
        self.onUnlockPin = onUnlockPin
        self.biometricAvailable = biometricAvailable
        self.onFinishedSetup = onFinishedSetup
        self.onSignOut = onSignOut
        self.onContextSwitch = onContextSwitch
        self.settingsName = settingsName
        self.settingsEmail = settingsEmail
        self.hidesGroupBottomNav = hidesGroupBottomNav
        self.sharedSession = sharedSession
        // Do not write @Published session fields here. SwiftUI recreates this view
        // during body, and RootShellView observes the shared Group session, so a
        // publish from init re-enters body and freezes the Group tab.
        let owned = GlobalV11Session(screenId: initialId, preview: preview)
        if sharedSession == nil {
            owned.email = productionEmail.isEmpty ? settingsEmail : productionEmail
            owned.password = productionPassword
            owned.name = settingsName.isEmpty ? productionName : settingsName
            owned.pin = productionPin
        }
        _ownedSession = StateObject(wrappedValue: owned)
    }

    var body: some View {
        GlobalV11HostContent(
            initialId: initialId,
            preview: preview,
            onClose: onClose,
            productionEmail: productionEmail,
            productionPassword: productionPassword,
            productionName: productionName,
            productionPin: productionPin,
            productionError: productionError,
            onEmail: onEmail,
            onPassword: onPassword,
            onEmailSignIn: onEmailSignIn,
            onGoogle: onGoogle,
            onApple: onApple,
            onSignUp: onSignUp,
            onSendReset: onSendReset,
            onConfirmPassword: onConfirmPassword,
            onUnlockPin: onUnlockPin,
            biometricAvailable: biometricAvailable,
            onFinishedSetup: onFinishedSetup,
            onSignOut: onSignOut,
            onContextSwitch: onContextSwitch,
            settingsName: settingsName,
            settingsEmail: settingsEmail,
            hidesGroupBottomNav: hidesGroupBottomNav,
            session: sharedSession ?? ownedSession
        )
    }
}

private struct GlobalV11HostContent: View {
    let initialId: String
    var preview: Bool
    var onClose: (() -> Void)? = nil
    var productionEmail: String = ""
    var productionPassword: String = ""
    var productionName: String = ""
    var productionPin: String = ""
    var productionError: String? = nil
    var onEmail: (String) -> Void = { _ in }
    var onPassword: (String) -> Void = { _ in }
    var onEmailSignIn: () -> Void = {}
    var onGoogle: () -> Void = {}
    var onApple: () -> Void = {}
    var onSignUp: (String, String, String) -> Void = { _, _, _ in }
    var onSendReset: (String) -> Void = { _ in }
    var onConfirmPassword: (String) -> Void = { _ in }
    var onUnlockPin: (String) -> Void = { _ in }
    var biometricAvailable: Bool = false
    var onFinishedSetup: ((String) -> Void)? = nil
    var onSignOut: (() -> Void)? = nil
    var onContextSwitch: ((String) -> Void)? = nil
    var settingsName: String = ""
    var settingsEmail: String = ""
    var hidesGroupBottomNav: Bool = false

    @ObservedObject var session: GlobalV11Session
    @State private var showGallery = false
    @State private var showNxt03 = false
    @State private var showNxt01 = false

    var body: some View {
        #if DEBUG
        if showGallery {
            GlobalV11GalleryView(onClose: { showGallery = false })
        } else if showNxt03 {
            Nxt03PersonalReferenceHost(onClose: { showNxt03 = false })
        } else if showNxt01 {
            Nxt01ReferenceHost(onClose: { showNxt01 = false })
        } else {
            hostBody
        }
        #else
        hostBody
        #endif
    }

    private var entry: GlobalScreenEntry {
        GlobalScreenCatalog.byId(session.screenId) ?? GlobalScreenCatalog.screens[0]
    }

    private var groupNav: Bool { GlobalScreenCatalog.showsGroupNav(entry) }

    private var chrome: GlobalV11Chrome {
        if entry.screenId == "state-splash" { return .splash }
        if entry.category == "Authentication" || entry.category == "Onboarding" { return .authLogo }
        if groupNav { return .group }
        return .titled
    }

    private var hostBody: some View {
        ZStack {
            ( !preview && session.screenId.hasPrefix("settings") ? UnifiedObsidian.canvas : GlobalV11Tokens.phoneBg ).ignoresSafeArea()
            VStack(spacing: 0) {
                switch chrome {
                case .splash:
                    EmptyView()
                case .authLogo:
                    GlobalV11AuthHeader(showBack: entry.screenId != "welcome", onBack: back)
                case .group:
                    let t = entry.template.flatMap { id in GlobalScreenCatalog.templates.first { $0.id == id } }
                    GlobalV11GroupHeader(
                        family: t?.family,
                        title: t.map { session.createdName ?? "Your \($0.name)" } ?? "Your Group Moments",
                        onInvite: { go("inviteJoin") },
                        onAdd: { go("groupTemplates") },
                        onProfile: { go("settings-settings") },
                        onContext: { c in
                            if c == "Group" { go("noGroups") }
                            else if let onContextSwitch { onContextSwitch(c) }
                            else { go(c == "Personal" ? "state-loadPersonal" : "state-loadBusiness") }
                        }
                    )
                case .titled:
                    GlobalV11TitledHeader(onBack: back)
                }
                GlobalV11Body(
                    session: session,
                    preview: preview,
                    productionError: productionError,
                    onEmail: { session.email = $0; onEmail($0) },
                    onPassword: { session.password = $0; onPassword($0) },
                    onEmailSignIn: onEmailSignIn,
                    onGoogle: onGoogle,
                    onApple: onApple,
                    onSignUp: onSignUp,
                    onSendReset: onSendReset,
                    onConfirmPassword: onConfirmPassword,
                    onUnlockPin: onUnlockPin,
                    biometricAvailable: biometricAvailable,
                    onFinishedSetup: onFinishedSetup,
                    onSignOut: onSignOut,
                    onCloseGallery: onClose
                )
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                #if DEBUG
                if !preview && (entry.screenId == "signin" || entry.screenId == "welcome") {
                    VStack(alignment: .leading, spacing: 4) {
                        Button("NXT-02 Global gallery (DEBUG · PREVIEW_FIXTURE)") { showGallery = true }
                        Button("NXT-03 Personal gallery (DEBUG · PREVIEW_FIXTURE)") { showNxt03 = true }
                        Button("NXT-01 references (DEBUG · PREVIEW_FIXTURE)") { showNxt01 = true }
                    }
                    .font(.jakarta(12))
                    .foregroundStyle(GlobalV11Tokens.muted)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 4)
                }
                #endif
                if groupNav && !hidesGroupBottomNav {
                    GlobalV11BottomNav(selected: entry.tab ?? "Pulse") { tab in
                        if let template = entry.template, entry.view == "groupEmpty" {
                            go("\(template)-\(tab)")
                        } else {
                            go(tab == "Pulse" ? "noGroups" : "noGroups-\(tab)")
                        }
                    }
                }
            }
            GlobalV11ToastHost(spec: session.toast, onAction: toastAction, onDismiss: { session.toast = nil }, noNav: !groupNav)
            if let title = session.sheetTitle {
                GlobalV11Sheet(title: title, onClose: { session.sheetTitle = nil }) {
                    GlobalV11SheetBody(session: session, preview: preview, go: go)
                }
            }
        }
        .environment(\.signedInSettingsObsidian, !preview && session.screenId.hasPrefix("settings"))
        .onAppear { seedSessionFromHostInputs() }
        .onChange(of: productionEmail) { _, _ in seedSessionFromHostInputs() }
        .onChange(of: productionPassword) { _, _ in seedSessionFromHostInputs() }
        .onChange(of: productionName) { _, _ in seedSessionFromHostInputs() }
        .onChange(of: productionPin) { _, _ in seedSessionFromHostInputs() }
        .onChange(of: settingsName) { _, _ in seedSessionFromHostInputs() }
        .onChange(of: settingsEmail) { _, _ in seedSessionFromHostInputs() }
        .onChange(of: productionError) { _, err in
            guard !preview, let err, !err.isEmpty else { return }
            let e = err.lowercased()
            if e.contains("lock") || e.contains("too many") || e.contains("too-many") { go("authLocked") }
            else if e.contains("expired") || e.contains("session") { go("authExpired") }
            else if session.screenId == "signin" || session.screenId == "signup" { go("authInvalid") }
        }
        .task(id: session.screenId) {
            if !preview && session.screenId == "state-splash" {
                try? await Task.sleep(nanoseconds: 900_000_000)
                go("welcome")
            }
        }
        .task(id: session.toast?.id) {
            guard let spec = session.toast, spec.durationMs > 0 else { return }
            try? await Task.sleep(nanoseconds: UInt64(spec.durationMs) * 1_000_000)
            if session.toast?.id == spec.id { session.toast = nil }
        }
    }

    private var titledHeaderTitle: String {
        if entry.view == "settings" { return "App & account" }
        if entry.category == "Feedback" { return "Feedback preview" }
        if entry.category == "App states" { return "Momentra" }
        if entry.category.hasPrefix("Group") { return "Group" }
        return "Momentra"
    }

    private func seedSessionFromHostInputs() {
        if !productionEmail.isEmpty, session.email != productionEmail {
            session.email = productionEmail
        }
        if !productionPassword.isEmpty, session.password != productionPassword {
            session.password = productionPassword
        }
        if !settingsName.isEmpty {
            if session.name != settingsName { session.name = settingsName }
        } else if !productionName.isEmpty, session.name != productionName {
            session.name = productionName
        }
        if !settingsEmail.isEmpty, session.email != settingsEmail {
            session.email = settingsEmail
        }
        if !productionPin.isEmpty, session.pin != productionPin {
            session.pin = productionPin
        }
    }

    private func go(_ id: String) {
        guard GlobalScreenCatalog.byId(id) != nil else { return }
        if id != session.screenId { session.history.append(session.screenId) }
        if session.screenId != id { session.screenId = id }
        if session.toast != nil { session.toast = nil }
        if session.sheetTitle != nil { session.sheetTitle = nil }
    }

    private func back() {
        if let prev = session.history.popLast() {
            session.screenId = prev
        } else {
            onClose?()
        }
    }

    private func toastAction() {
        let t = session.toast
        session.toast = nil
        switch t?.id {
        case "warning": go("empty-budget")
        case "error": go("state-saveFailed")
        case "offline": go("state-offline")
        case "queued": go("state-queued")
        case "permission": go("settings-security")
        case "validation": go("state-validation")
        case "session": go("signin")
        case "announcement": go("state-notifications")
        default:
            var s = GlobalV11ToastTypes.spec("success")
            s.title = "Change undone"
            s.copy = "The demo task was restored."
            s.action = nil
            session.toast = s
        }
    }
}

private struct GlobalV11SheetBody: View {
    @ObservedObject var session: GlobalV11Session
    var preview: Bool
    var go: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            switch session.sheetKind {
            case "provider":
                GlobalV11Hero(art: "secure", kicker: "ACCOUNT", title: "Provider sign-in", copy: "This is a simulated provider consent screen.", dark: true)
                GlobalV11Notice(type: "info", title: "Demo only", copy: "No Google or Apple account is accessed.")
                if preview {
                    GlobalV11PrimaryButton(label: "Continue in preview") { session.sheetTitle = nil; go("authSuccess") }
                }
                GlobalV11PrimaryButton(label: "Cancel", kind: .ghost) { session.sheetTitle = nil }
            case "discard":
                GlobalV11Notice(type: "warn", title: "This removes your demo draft", copy: "Your existing Moments will not be affected.")
                GlobalV11PrimaryButton(label: "Keep draft", kind: .secondary) { session.sheetTitle = nil }
                GlobalV11PrimaryButton(label: "Discard draft", kind: .danger) {
                    session.draftSaved = false
                    session.setupName = ""; session.setupPeople = ""; session.setupBudget = ""
                    session.sheetTitle = nil
                    go("noGroups")
                    session.toast = GlobalV11ToastTypes.spec("deleted")
                }
            case "record":
                GlobalV11Hero(art: "plan", kicker: "QUICK ADD", title: session.sheetTitle ?? "Record", copy: "Record once. Keep your group in sync.")
                GlobalV11Field(label: "Description", value: $session.recordDesc, placeholder: "What are you adding?")
                GlobalV11Field(label: "Amount", value: $session.recordAmount, placeholder: "0.00")
                GlobalV11PrimaryButton(label: "Save preview record") {
                    guard !session.recordDesc.isEmpty else { return }
                    if preview {
                        session.localRecords.append((session.sheetTitle ?? "", session.recordDesc))
                        session.sheetTitle = nil
                        session.recordDesc = ""
                        session.toast = GlobalV11ToastTypes.spec("success")
                    } else {
                        session.sheetTitle = nil
                        var spec = GlobalV11ToastTypes.spec("info")
                        spec.title = "Preview only"
                        spec.copy = "Group records stay local until the Group backend slice."
                        spec.action = nil
                        session.toast = spec
                    }
                }
            case "deleteAccount":
                GlobalV11Notice(type: "error", title: "Account deletion is irreversible in production", copy: "This screen does not delete an actual account.")
                GlobalV11PrimaryButton(label: "Cancel", kind: .secondary) { session.sheetTitle = nil }
                GlobalV11PrimaryButton(label: "Preview confirmation", kind: .danger) {
                    session.sheetTitle = nil
                    var spec = GlobalV11ToastTypes.spec("info")
                    spec.title = "Deletion preview only"
                    spec.copy = "No account was deleted."
                    spec.action = nil
                    session.toast = spec
                }
            default:
                GlobalV11Notice(type: "info", title: session.sheetTitle ?? "Preview", copy: "No external action executed.")
                GlobalV11PrimaryButton(label: "Close", kind: .secondary) { session.sheetTitle = nil }
            }
        }
    }
}

private func showToast(_ session: GlobalV11Session, _ id: String, title: String? = nil, copy: String? = nil) {
    var spec = GlobalV11ToastTypes.spec(id)
    if let title { spec.title = title }
    if let copy { spec.copy = copy }
    session.toast = spec
}

private struct GlobalV11Body: View {
    @ObservedObject var session: GlobalV11Session
    var preview: Bool
    var productionError: String?
    var onEmail: (String) -> Void
    var onPassword: (String) -> Void
    var onEmailSignIn: () -> Void
    var onGoogle: () -> Void
    var onApple: () -> Void
    var onSignUp: (String, String, String) -> Void
    var onSendReset: (String) -> Void
    var onConfirmPassword: (String) -> Void
    var onUnlockPin: (String) -> Void
    var biometricAvailable: Bool
    var onFinishedSetup: ((String) -> Void)?
    var onSignOut: (() -> Void)?
    var onCloseGallery: (() -> Void)?

    private var entry: GlobalScreenEntry {
        GlobalScreenCatalog.byId(session.screenId) ?? GlobalScreenCatalog.screens[0]
    }

    private func go(_ id: String) {
        guard GlobalScreenCatalog.byId(id) != nil else { return }
        if id != session.screenId { session.history.append(session.screenId) }
        session.screenId = id
        session.toast = nil
        session.sheetTitle = nil
    }

    var body: some View {
        switch entry.view {
        case "welcome": welcome
        case "signin": signin
        case "signup": signup
        case "verify":
            GlobalV11Scroll {
                GlobalV11Centered(art: "invite", title: "Check your inbox", copy: "A production verification link would be sent to \(session.email.isEmpty ? "your email" : session.email). \(preview ? "No message has actually been sent." : "Check your inbox, then continue.")") {
                    GlobalV11PrimaryButton(label: preview ? "Simulate verified email" : "Continue") { go("onIntro") }
                    GlobalV11PrimaryButton(label: preview ? "Resend preview link" : "Resend verification", kind: .secondary) {
                        showToast(session, "info", title: preview ? "Verification preview" : "Verification requested", copy: preview ? "No email was sent." : "If the address can receive mail, a link was requested.")
                    }
                    GlobalV11PrimaryButton(label: "Change email", kind: .ghost) { go("signup") }
                }
            }
        case "forgot": forgot
        case "resetSent":
            GlobalV11Scroll {
                GlobalV11Centered(art: "invite", title: "Check your email", copy: "If an account exists, a reset link would arrive in the inbox. \(preview ? "This is a local simulation." : "This does not reveal whether the address is registered.")") {
                    if preview { GlobalV11PrimaryButton(label: "Preview reset password") { go("resetPassword") } }
                    GlobalV11PrimaryButton(label: "Return to sign in", kind: .secondary) { go("signin") }
                }
            }
        case "resetPassword": reset
        case "authSuccess":
            GlobalV11Scroll {
                GlobalV11Centered(art: "check", title: "You’re signed in.", copy: preview ? "Your preview account is ready. Continue to personalize Momentra." : "Continue to personalize Momentra.") {
                    GlobalV11PrimaryButton(label: "Continue to onboarding") { go("onIntro") }
                    if preview { GlobalV11PrimaryButton(label: "Open Group workspace", kind: .secondary) { go("noGroups") } }
                }
            }
        case "authInvalid":
            GlobalV11Scroll {
                GlobalV11Centered(art: "secure", title: "Couldn’t sign you in", copy: "Check your email and password or reset your password.") {
                    GlobalV11PrimaryButton(label: "Try again") { go("signin") }
                    GlobalV11PrimaryButton(label: "Reset password", kind: .secondary) { go("forgot") }
                }
            }
        case "authExpired":
            GlobalV11Scroll {
                GlobalV11Centered(art: "secure", title: "Your session has expired", copy: "For your privacy, sign in again before returning to your workspace.") {
                    GlobalV11PrimaryButton(label: "Sign in again") { go("signin") }
                }
            }
        case "authLocked":
            GlobalV11Scroll {
                GlobalV11Centered(art: "secure", title: "Account temporarily locked", copy: "Try again later or contact support. Your protected records are not visible.") {
                    GlobalV11PrimaryButton(label: "Contact support") { go("settings-help") }
                    GlobalV11PrimaryButton(label: "Back to sign in", kind: .secondary) { go("signin") }
                }
            }
        case "onIntro": intro
        case "onProfile": profile
        case "onRegion": region
        case "onContext": context
        case "onNotice": notice
        case "onSecurity": securityOnboard
        case "onDone":
            GlobalV11Scroll {
                GlobalV11Centered(art: "check", title: "Ready for your first moment.", copy: "Your preferences are set. Start in \(session.startContext).") {
                    GlobalV11PrimaryButton(label: "Open Momentra") {
                        if let onFinishedSetup { onFinishedSetup(session.startContext) }
                        else { go(session.startContext == "Group" ? "noGroups" : session.startContext == "Personal" ? "state-loadPersonal" : "state-loadBusiness") }
                    }
                }
            }
        case "noGroups": noGroups
        case "groupTemplates": templates
        case "groupSetup": setup
        case "draft":
            GlobalV11Scroll {
                GlobalV11Centered(art: "plan", title: "Continue your setup", copy: "Your \(GlobalScreenCatalog.templates.first { $0.id == session.lastTemplate }?.name ?? "Group") draft is not yet an active Moment.") {
                    GlobalV11PrimaryButton(label: "Resume setup") { go("groupSetup") }
                    GlobalV11PrimaryButton(label: "Discard setup", kind: .secondary) { session.sheetTitle = "Discard setup?"; session.sheetKind = "discard" }
                }
            }
        case "inviteJoin": inviteJoin
        case "invitePreview": invitePreview
        case "invitePending":
            GlobalV11Scroll {
                GlobalV11Centered(art: "clock", title: "Waiting for approval", copy: "The organizer needs to approve your join request before you can access the Moment.") {
                    if preview { GlobalV11PrimaryButton(label: "Simulate approval") { go("joinSuccess") } }
                    GlobalV11PrimaryButton(label: "Cancel request", kind: .secondary) { go("noGroups") }
                }
            }
        case "inviteExpired":
            GlobalV11Scroll {
                GlobalV11Centered(art: "invite", title: "This invitation has expired", copy: "Ask the organizer for a new code or link.") {
                    GlobalV11PrimaryButton(label: "Try another code") { go("inviteJoin") }
                    GlobalV11PrimaryButton(label: "Return to Group", kind: .secondary) { go("noGroups") }
                }
            }
        case "inviteInvalid":
            GlobalV11Scroll {
                GlobalV11Centered(art: "search", title: "We couldn’t find that invite", copy: "Check the invitation code or ask the organizer for a new link.") {
                    GlobalV11PrimaryButton(label: "Try again") { go("inviteJoin") }
                    GlobalV11PrimaryButton(label: "Back to Group", kind: .secondary) { go("noGroups") }
                }
            }
        case "guestRSVP": guest
        case "guestConfirm":
            GlobalV11Scroll {
                GlobalV11Centered(art: "check", title: "RSVP recorded", copy: "Your response: \(session.guestAnswer). This is a public guest preview, not a Momentra membership.") {
                    GlobalV11PrimaryButton(label: "View invitation") { go("guestRSVP") }
                }
            }
        case "joinSuccess":
            GlobalV11Scroll {
                GlobalV11Centered(art: "check", title: "Welcome to the group.", copy: preview ? "Your preview membership is ready; role-based access will apply." : "Membership still requires organizer approval in production.") {
                    GlobalV11PrimaryButton(label: preview ? "Open trip" : "Return to Group") {
                        if preview { session.createdTemplate = "trip"; session.createdName = "Weekend getaway"; go("trip-Pulse") }
                        else { go("noGroups") }
                    }
                }
            }
        case "inviteRemoved":
            GlobalV11Scroll {
                GlobalV11Centered(art: "secure", title: "You no longer have access", copy: "This group membership was removed. Go back to your own moments.") {
                    GlobalV11PrimaryButton(label: "Return to Group") { go("noGroups") }
                }
            }
        case "groupEmpty": groupEmpty
        case "recordEmpty":
            GlobalV11Scroll {
                GlobalV11Heading(title: entry.title, sub: "GROUP · RECORDS")
                GlobalV11Centered(art: entry.art ?? "plan", title: entry.title, copy: entry.copy ?? "") {
                    GlobalV11PrimaryButton(label: entry.cta ?? "Continue") { session.sheetTitle = entry.cta; session.sheetKind = "record" }
                    GlobalV11PrimaryButton(label: "Return to Group", kind: .secondary) { go("noGroups") }
                }
            }
        case "appState": appState
        case "toasts": toasts
        case "banners": banners
        case "dialogConfirm": dialog
        case "settings": settings
        default:
            Text("No composer for \(entry.screenId)").foregroundStyle(GlobalV11Tokens.muted).padding(24)
        }
    }

    private var welcome: some View {
        ScrollView {
            VStack(spacing: 8) {
                GlobalV11Art(kind: "people", size: 185)
                Text("Life is made of moments.").font(.jakarta(32, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).multilineTextAlignment(.center)
                Text("Keep your personal life, your people and your business moving together.").font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.muted).multilineTextAlignment(.center)
                HStack(spacing: 8) {
                    metric("Personal", "Life & money", GlobalV11Tokens.personal)
                    metric("Group", "Better together", GlobalV11Tokens.group)
                    metric("Business", "Work & growth", GlobalV11Tokens.mintSoft)
                }
                .padding(.vertical, 8)
                GlobalV11PrimaryButton(label: "Create your account") { go("signup") }
                GlobalV11PrimaryButton(label: "Sign in", kind: .secondary) { go("signin") }
                GlobalV11PrimaryButton(label: "Explore preview", kind: .ghost) { go("onIntro") }
                if preview {
                    Text("Prototype only · no live sign-in.").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                }
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 8)
        }
        .background(GlobalV11Tokens.phoneBg)
    }

    private func metric(_ title: String, _ sub: String, _ color: Color) -> some View {
        let icon = title == "Group" ? "people" : title == "Business" ? "moments" : "profile"
        let shell: Color = title == "Personal" ? Color(hex: 0x1B4054) : title == "Business" ? Color(hex: 0x1B3A34) : GlobalV11Tokens.iconShell
        return VStack(alignment: .leading, spacing: 4) {
            ZStack {
                RoundedRectangle(cornerRadius: 10, style: .continuous).fill(shell)
                GlobalV11Glyph(kind: icon, color: color, size: 18)
            }
            .frame(width: 32, height: 32)
            Text(title).font(.jakarta(13, weight: .bold)).foregroundStyle(color)
            Text(sub).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(GlobalV11Tokens.card)
        .overlay(RoundedRectangle(cornerRadius: 15).stroke(Color(hex: 0x34495F), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
    }

    private var signin: some View {
        GlobalV11Scroll {
            GlobalV11AuthTitle(art: "secure", title: "Good to see you.", copy: "Sign in to continue your moments.")
            GlobalV11Field(label: "Email", value: $session.email, placeholder: "you@example.com")
                .onChange(of: session.email) { _, v in onEmail(v) }
            GlobalV11Field(label: "Password", value: $session.password, placeholder: "Your password", password: true)
                .padding(.top, 12)
                .onChange(of: session.password) { _, v in onPassword(v) }
            HStack { Spacer(); Button("Forgot password?") { go("forgot") }.font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.light) }
            if let productionError, !productionError.isEmpty {
                Text(productionError).font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.error)
            }
            GlobalV11PrimaryButton(label: "Sign in") { if preview { go("authSuccess") } else { onEmailSignIn() } }
            providerRow
            GlobalV11PrimaryButton(label: "New here? Create account", kind: .ghost) { go("signup") }
            if preview { GlobalV11PrimaryButton(label: "Try demo sign-in", kind: .secondary) { go("authSuccess") } }
        }
    }

    private var providerRow: some View {
        VStack(spacing: 10) {
            Text("or continue with").font(.jakarta(11)).foregroundStyle(Color(hex: 0x9EB4C6)).frame(maxWidth: .infinity)
            HStack(spacing: 9) {
                ZStack(alignment: .leading) {
                    GlobalV11PrimaryButton(label: "Google", kind: .secondary, icon: "") {
                        if preview { session.sheetTitle = "Continue with Google"; session.sheetKind = "provider" }
                        else { onGoogle() }
                    }
                    Text("G").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.personal).padding(.leading, 16)
                }
                ZStack(alignment: .leading) {
                    GlobalV11PrimaryButton(label: "Apple", kind: .secondary, icon: "") {
                        if preview {
                            session.sheetTitle = "Continue with Apple"
                            session.sheetKind = "provider"
                        } else {
                            onApple()
                        }
                    }
                    Text("●").font(.system(size: 12)).foregroundStyle(Color(hex: 0xE5EDF8)).padding(.leading, 18)
                }
            }
        }
    }

    private var signup: some View {
        GlobalV11Scroll {
            GlobalV11AuthTitle(art: "people", title: "Make room for more.", copy: "Create one account for every context.")
            GlobalV11Field(label: "Full name", value: $session.name, placeholder: "Your name")
            GlobalV11Field(label: "Email", value: $session.email, placeholder: "you@example.com").padding(.top, 10)
                .onChange(of: session.email) { _, v in onEmail(v) }
            GlobalV11Field(label: "Password", value: $session.password, placeholder: "At least 8 characters", password: true).padding(.top, 10)
                .onChange(of: session.password) { _, v in onPassword(v) }
            GlobalV11Field(label: "Confirm password", value: $session.confirm, placeholder: "Re-enter password", password: true).padding(.top, 10)
            Button {
                session.consent.toggle()
            } label: {
                HStack(alignment: .top, spacing: 9) {
                    Text(session.consent ? "☑" : "☐").foregroundStyle(GlobalV11Tokens.gold)
                    Text("I agree to the terms and privacy notice (\(preview ? "preview" : "required")).")
                        .font(.jakarta(12)).foregroundStyle(Color(hex: 0xBDD0E1))
                }
            }
            .buttonStyle(.plain)
            .padding(.top, 10)
            if let productionError, !productionError.isEmpty {
                Text(productionError).font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.error)
            }
            GlobalV11PrimaryButton(label: "Create account") {
                if session.name.isEmpty || session.password.count < 8 || session.password != session.confirm || !session.consent {
                    showToast(session, "validation", title: "Check the highlighted fields", copy: "Your input stays on this screen.")
                    return
                }
                if preview { go("verify") }
                else { onSignUp(session.name, session.email, session.password); go("verify") }
            }
            .padding(.top, 10)
            providerRow
            GlobalV11PrimaryButton(label: "Already have an account? Sign in", kind: .ghost) { go("signin") }
        }
    }

    private var forgot: some View {
        GlobalV11Scroll {
            GlobalV11AuthTitle(art: "invite", title: "Forgot your password?", copy: "Enter the email associated with your account.")
            GlobalV11Field(label: "Email address", value: $session.email, placeholder: "you@example.com")
                .onChange(of: session.email) { _, v in onEmail(v) }
            if let productionError, !productionError.isEmpty {
                Text(productionError).font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.error)
            }
            GlobalV11PrimaryButton(label: preview ? "Send reset link (preview)" : "Send reset link") {
                if preview { go("resetSent") } else { onSendReset(session.email); go("resetSent") }
            }
            .padding(.top, 12)
            GlobalV11PrimaryButton(label: "Back to sign in", kind: .ghost) { go("signin") }
        }
    }

    private var reset: some View {
        GlobalV11Scroll {
            GlobalV11AuthTitle(art: "secure", title: "Set a new password", copy: "Use a strong password. This screen simulates a valid reset link.")
            GlobalV11Field(label: "Password", value: $session.password, placeholder: "At least 8 characters", password: true)
                .onChange(of: session.password) { _, v in onPassword(v) }
            GlobalV11Field(label: "Confirm password", value: $session.confirm, placeholder: "Re-enter password", password: true).padding(.top, 10)
            GlobalV11PrimaryButton(label: "Reset password") {
                if session.password.count < 8 || session.password != session.confirm {
                    showToast(session, "validation"); return
                }
                if !preview { onConfirmPassword(session.password) }
                go("signin")
                showToast(session, "success", title: "Password reset preview", copy: "No real password changed.")
            }
            .padding(.top, 12)
        }
    }

    private var intro: some View {
        let data = [
            ("money", "Personal", "Take care of your money, wellbeing and everyday plans."),
            ("people", "Group", "Bring people, costs, plans and memories together."),
            ("goal", "Business", "Run your business in moments, from work to results."),
        ]
        let step = min(max(session.onStep, 0), 2)
        let color = [GlobalV11Tokens.personal, GlobalV11Tokens.group, GlobalV11Tokens.mintSoft][step]
        return GlobalV11Scroll {
            GlobalV11Stepper(count: 3, done: step + 1)
            ZStack {
                RoundedRectangle(cornerRadius: 22).fill(GlobalV11Tokens.authIllustrationBrush).frame(height: 225)
                GlobalV11Art(kind: data[step].0, size: 164)
            }
            Text(data[step].1.uppercased()).font(.jakarta(10, weight: .bold)).foregroundStyle(color).padding(.top, 12)
            Text("One life. More moments.").font(.jakarta(28, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.top, 7)
            Text(data[step].2).font(.jakarta(14)).foregroundStyle(GlobalV11Tokens.muted).padding(.top, 8).padding(.bottom, 16)
            GlobalV11PrimaryButton(label: step == 2 ? "Get started" : "Continue") {
                if step == 2 { go("onProfile") } else { session.onStep += 1 }
            }
            GlobalV11PrimaryButton(label: "Skip introduction", kind: .ghost) { go("onProfile") }.padding(.top, 8)
        }
    }

    private var profile: some View {
        GlobalV11Scroll {
            GlobalV11Stepper(count: 6, done: 1)
            GlobalV11AuthTitle(art: "people", title: "What should we call you?", copy: "Set up your profile. You can update it later.")
            GlobalV11Field(label: "Display name", value: $session.name, placeholder: "Your name")
            GlobalV11PrimaryButton(label: "Continue") {
                if session.name.isEmpty { showToast(session, "validation", title: "Enter your name", copy: "Display name is required.") }
                else { go("onRegion") }
            }
            .padding(.top, 12)
        }
    }

    private var region: some View {
        GlobalV11Scroll {
            GlobalV11Stepper(count: 6, done: 2)
            GlobalV11AuthTitle(art: "goal", title: "Make it local.", copy: "Choose your region and display preferences.")
            GlobalV11SelectRow(label: "Country", value: session.country, options: ["India", "United States", "United Kingdom", "Germany", "Australia", "Other"]) { session.country = $0 }
            GlobalV11SelectRow(label: "Base currency", value: session.currency, options: ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "AED", "SGD"]) { session.currency = $0 }
            GlobalV11SelectRow(label: "Time zone", value: session.timezone, options: ["Asia/Kolkata", "UTC", "America/New_York", "Europe/London", "Europe/Berlin", "Australia/Sydney"]) { session.timezone = $0 }
            GlobalV11SelectRow(label: "Language", value: session.language, options: ["English", "Hindi", "Telugu", "German"]) { session.language = $0 }
            GlobalV11PrimaryButton(label: "Continue") { go("onContext") }
        }
    }

    private var context: some View {
        GlobalV11Scroll {
            GlobalV11Stepper(count: 6, done: 3)
            GlobalV11AuthTitle(art: "people", title: "Where would you like to start?", copy: "Switch contexts anytime from the top bar.")
            ForEach([
                ("Personal", "money", "Life, money and wellbeing"),
                ("Group", "people", "Plans, expenses and memories with people"),
                ("Business", "goal", "Company, operations and growth"),
            ], id: \.0) { name, art, copy in
                let color = name == "Personal" ? GlobalV11Tokens.personal : name == "Business" ? GlobalV11Tokens.business : GlobalV11Tokens.group
                Button {
                    session.startContext = name
                    go("onNotice")
                } label: {
                    HStack {
                        GlobalV11Art(kind: art, size: 58)
                        VStack(alignment: .leading) {
                            Text(name).font(.jakarta(15, weight: .bold)).foregroundStyle(color)
                            Text(copy).font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.muted)
                        }
                        Spacer()
                        Text("›").foregroundStyle(GlobalV11Tokens.muted)
                    }
                    .padding(13)
                    .background(GlobalV11Tokens.card)
                    .overlay(RoundedRectangle(cornerRadius: 15).stroke(GlobalV11Tokens.line, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.vertical, 4)
            }
        }
    }

    private var notice: some View {
        GlobalV11Scroll {
            GlobalV11Stepper(count: 6, done: 4)
            GlobalV11AuthTitle(art: "bell", title: "Stay in the loop.", copy: "Get useful reminders, invitations and important updates.")
            GlobalV11Notice(type: "info", title: "You’re in control", copy: "Set notification preferences for each context.")
            GlobalV11PrimaryButton(label: "Enable notification preview") { session.notifications = true; go("onSecurity") }.padding(.top, 12)
            GlobalV11PrimaryButton(label: "Not now", kind: .secondary) { session.notifications = false; go("onSecurity") }.padding(.top, 8)
        }
    }

    private var securityOnboard: some View {
        GlobalV11Scroll {
            GlobalV11Stepper(count: 6, done: 5)
            GlobalV11AuthTitle(art: "secure", title: "Your moments stay yours.", copy: "Use the device’s secure authentication when supported.")
            GlobalV11RowList {
                GlobalV11ToggleRow(title: "Biometric unlock preview", desc: "Face or fingerprint on supported devices", checked: session.biometric) { session.biometric.toggle() }
                GlobalV11ToggleRow(title: "App lock PIN preview", desc: "Additional local protection", checked: session.pinPref) { session.pinPref.toggle() }
            }
            Text("These switches preview preferences only; no actual device security is enabled.")
                .font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted).padding(.vertical, 10)
            GlobalV11PrimaryButton(label: "Continue") { go("onDone") }
            GlobalV11PrimaryButton(label: "Set up later", kind: .ghost) { go("onDone") }.padding(.top, 8)
        }
    }

    private var noGroups: some View {
        let tab = entry.tab ?? "Pulse"
        let data: [String] = {
            switch tab {
            case "Moments": return ["plan", "No Group Moments yet.", "Create a shared Moment or join one with an invitation.", "Your moments will appear here."]
            case "Add": return ["purchase", "Choose a Moment first.", "Quick Adds need an active Group Moment. Create one or join a shared group before recording expenses, tasks or contributions.", "Quick Adds will be available after joining."]
            case "Life": return ["clock", "Nothing to coordinate yet.", "Your group tasks, announcements, upcoming plans and activity will appear once you join or create a Moment.", "No upcoming group activities."]
            case "Memory": return ["memory", "Your shared story starts here.", "Create or join a Moment to collect memories, milestones and stories together.", "No shared memories yet."]
            default: return ["people", "Make something happen together.", "Create a trip, plan a celebration, live together or pursue a shared goal.", "Your next moment starts here."]
            }
        }()
        let headingTitle = tab == "Pulse" ? "Better together." : tab
        let headingSub = "GROUP · \(tab == "Pulse" ? "YOUR PEOPLE, YOUR PLANS" : tab.uppercased())"
        return GlobalV11Scroll {
            GlobalV11Heading(title: headingTitle, sub: headingSub) { go("settings-settings") }
            GlobalV11Hero(art: data[0], kicker: "NO GROUP MOMENTS", title: data[1], copy: data[2])
            GlobalV11PrimaryButton(label: "Create a Group Moment") { go("groupTemplates") }.padding(.top, 12)
            GlobalV11PrimaryButton(label: "Join with invite code / QR", kind: .secondary) { go("inviteJoin") }.padding(.top, 8)
            Text(tab == "Add" ? "What you’ll be able to add" : tab == "Moments" ? "Choose how to start" : tab == "Memory" ? "Your shared memories" : tab == "Life" ? "Your Group life" : "Find your kind of moment")
                .font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.top, 18).padding(.bottom, 9)
            if tab == "Pulse" || tab == "Moments" {
                let cards = [
                    ["Shared Experiences", "trip", "Trips, weddings, celebrations and offsites"],
                    ["Shared Living", "living", "Flatmates, family, co-living and custom"],
                    ["Shared Pursuits", "goal", "Shared purchases and goals"],
                    ["Community", "people", "Activities and people who matter"],
                ]
                ForEach(Array(cards.chunked(2).enumerated()), id: \.offset) { _, row in
                    HStack(spacing: 9) {
                        ForEach(row, id: \.self) { x in
                            Button { go("groupTemplates") } label: {
                                VStack(alignment: .leading) {
                                    GlobalV11Art(kind: x[1], size: 68).frame(maxWidth: .infinity, alignment: .trailing)
                                    Text(x[0]).font(.jakarta(14, weight: .bold)).foregroundStyle(Color(hex: 0xF1F4FC))
                                    Text(x[2]).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                                }
                                .padding(12)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color(hex: 0x17283B))
                                .overlay(RoundedRectangle(cornerRadius: 15).stroke(Color(hex: 0x33465E), lineWidth: 1))
                                .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.bottom, 9)
                }
            } else if tab == "Add" {
                GlobalV11RowList {
                    ForEach(["Expense", "Contribution", "Plan", "Memory"], id: \.self) { x in
                        HStack {
                            Text(x).font(.jakarta(13, weight: .semibold)).foregroundStyle(GlobalV11Tokens.text)
                            Spacer()
                            Text("Requires an active Group Moment").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                        }
                        .padding(12)
                        .opacity(0.65)
                    }
                }
            } else {
                VStack(spacing: 8) {
                    GlobalV11Art(kind: data[0], size: 132)
                    Text(data[3]).font(.jakarta(17, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).multilineTextAlignment(.center)
                    Text("Nothing is missing—this is your first step.").font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.muted)
                }
                .padding(16)
                .frame(maxWidth: .infinity)
                .background(Color(hex: 0x142337))
                .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color(hex: 0x5D4636), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            }
            if preview {
                GlobalV11PrimaryButton(label: "Explore all screen states", kind: .ghost) { onCloseGallery?() }.padding(.top, 12)
            }
        }
    }

    private var templates: some View {
        GlobalV11Scroll {
            GlobalV11Heading(title: "What are you planning?", sub: "GROUP · NEW MOMENT")
            GlobalV11Hero(art: "people", kicker: "YOUR PEOPLE", title: "Start together", copy: "Choose a template to get the right tools.")
            ForEach(["Shared Experiences", "Shared Living", "Shared Pursuits", "Community"], id: \.self) { family in
                Text(family).font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.top, 18).padding(.bottom, 9)
                let items = GlobalScreenCatalog.templates.filter { $0.family == family }
                ForEach(Array(items.chunked(2).enumerated()), id: \.offset) { _, row in
                    HStack(spacing: 9) {
                        ForEach(row, id: \.id) { t in
                            Button {
                                session.lastTemplate = t.id
                                session.setupStep = 0
                                session.setupName = ""; session.setupPeople = ""; session.setupBudget = ""
                                session.draftSaved = false
                                go("groupSetup")
                            } label: {
                                VStack(alignment: .leading) {
                                    GlobalV11Art(kind: t.art, size: 68).frame(maxWidth: .infinity, alignment: .trailing)
                                    Text(t.name).font(.jakarta(14, weight: .bold)).foregroundStyle(Color(hex: 0xF1F4FC))
                                    Text(t.desc).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                                }
                                .padding(12)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color(hex: 0x17283B))
                                .overlay(RoundedRectangle(cornerRadius: 15).stroke(Color(hex: 0x33465E), lineWidth: 1))
                                .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                        if row.count == 1 { Color.clear.frame(maxWidth: .infinity) }
                    }
                    .padding(.bottom, 9)
                }
            }
        }
    }

    private var setup: some View {
        let t = GlobalScreenCatalog.templates.first { $0.id == session.lastTemplate } ?? GlobalScreenCatalog.templates[0]
        let titles = ["Give it a name", "Bring your people", "Review your Moment"]
        let copies = ["Create a shared space.", "Invite people now or later.", "Start with the basics; adjust anytime."]
        let step = min(max(session.setupStep, 0), 2)
        return GlobalV11Scroll {
            GlobalV11Stepper(count: 3, done: step + 1)
            GlobalV11Hero(art: t.art, kicker: "STEP \(step + 1) OF 3 · \(t.name)", title: titles[step], copy: copies[step])
            Group {
                if step == 0 {
                    GlobalV11Field(label: "Moment name", value: $session.setupName, placeholder: "e.g. My \(t.name)")
                } else if step == 1 {
                    GlobalV11Field(label: "People (optional)", value: $session.setupPeople, placeholder: "Names separated by commas")
                    GlobalV11Field(label: "Budget / target (optional)", value: $session.setupBudget, placeholder: "Not set").padding(.top, 10)
                } else {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("NAME").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                        Text(session.setupName.isEmpty ? "Untitled" : session.setupName).font(.jakarta(17, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
                        Text(t.name).font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.muted)
                        Text("People: \(session.setupPeople.isEmpty ? "Invite later" : session.setupPeople)").foregroundStyle(GlobalV11Tokens.text).padding(.top, 10)
                        Text("Budget: \(session.setupBudget.isEmpty ? "Not set" : session.setupBudget)").foregroundStyle(GlobalV11Tokens.text)
                    }
                    .padding(13)
                    .background(GlobalV11Tokens.card)
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: 0x334A60), lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
            }
            .padding(.top, 12)
            GlobalV11PrimaryButton(label: step == 2 ? "Create preview Moment" : "Continue") {
                if step == 0 && session.setupName.isEmpty {
                    showToast(session, "validation", title: "Name required", copy: "Enter a name for your Moment.")
                    return
                }
                if step < 2 { session.setupStep += 1 }
                else {
                    session.createdTemplate = session.lastTemplate
                    session.createdName = session.setupName
                    session.draftSaved = false
                    go("\(session.lastTemplate)-Pulse")
                    showToast(session, "success", title: "Moment created", copy: "Your preview Moment is ready.")
                }
            }
            .padding(.top, 12)
            GlobalV11PrimaryButton(label: "Save setup draft", kind: .secondary) {
                session.draftSaved = true
                go("groupDraft")
                showToast(session, "success", title: "Draft saved", copy: "Resume or discard it from the draft screen.")
            }
            .padding(.top, 8)
            if step > 0 { GlobalV11PrimaryButton(label: "Back", kind: .ghost) { session.setupStep -= 1 }.padding(.top, 8) }
            else { GlobalV11PrimaryButton(label: "Choose another template", kind: .ghost) { go("groupTemplates") }.padding(.top, 8) }
        }
    }

    private var inviteJoin: some View {
        GlobalV11Scroll {
            GlobalV11AuthTitle(art: "invite", title: "Join your people", copy: "Use an invite code, link or QR from a group organizer.")
            GlobalV11Field(label: "Invite code or link", value: $session.inviteCode, placeholder: preview ? "Try DEMO2026 or EXPIRED" : "Enter invite code")
            GlobalV11PrimaryButton(label: "Preview invitation") {
                let v = session.inviteCode.trimmingCharacters(in: .whitespacesAndNewlines)
                if v.isEmpty { showToast(session, "validation", title: "Enter an invitation code.", copy: "Code is required.") }
                else if v.lowercased().contains("expired") { go("inviteExpired") }
                else if preview && (v.lowercased() == "goa2026" || v.lowercased() == "demo2026" || v.hasPrefix("http")) { go("invitePreview") }
                else if !preview && !v.isEmpty { go("invitePreview") }
                else { go("inviteInvalid") }
            }
            .padding(.top, 12)
            if preview {
                GlobalV11PrimaryButton(label: "Scan QR (preview)", kind: .secondary) { session.inviteCode = "DEMO2026"; go("invitePreview") }.padding(.top, 8)
            }
            GlobalV11Notice(type: "info", title: "Your access is private", copy: "Joining a group requires a valid invitation or organizer approval.").padding(.top, 10)
        }
    }

    private var invitePreview: some View {
        GlobalV11Scroll {
            GlobalV11Heading(title: "You’re invited", sub: "GROUP INVITATION")
            GlobalV11Hero(art: "trip", kicker: preview ? "DEMO INVITATION" : "INVITATION", title: "Weekend getaway", copy: "Invited by the organizer · Member")
            VStack(alignment: .leading, spacing: 4) {
                Text("What you can access").font(.jakarta(13, weight: .semibold)).foregroundStyle(GlobalV11Tokens.text)
                Text("Shared trip plans and records allowed for the member role.").font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.muted)
            }
            .padding(13)
            .background(GlobalV11Tokens.card)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .padding(.top, 12)
            GlobalV11PrimaryButton(label: "Join this Moment") { go("joinSuccess") }.padding(.top, 12)
            GlobalV11PrimaryButton(label: "Request approval instead", kind: .secondary) { go("invitePending") }.padding(.top, 8)
            GlobalV11PrimaryButton(label: "Decline", kind: .ghost) { go("noGroups") }.padding(.top, 8)
        }
    }

    private var guest: some View {
        GlobalV11Scroll {
            GlobalV11Heading(title: "You’re invited!", sub: "PUBLIC RSVP")
            GlobalV11Hero(art: "party", kicker: "CELEBRATION", title: "A celebration together", copy: "Saturday · Invitation preview")
            GlobalV11Field(label: "Guest name", value: $session.guestName, placeholder: "Your name").padding(.top, 12)
            GlobalV11SelectRow(label: "Your RSVP", value: session.guestAnswer, options: ["Coming", "Maybe", "Not coming"]) { session.guestAnswer = $0 }.padding(.top, 10)
            GlobalV11Field(label: "Dietary preference (optional)", value: $session.guestFood, placeholder: "Any requirements?")
            GlobalV11PrimaryButton(label: "Submit RSVP") {
                if session.guestName.isEmpty { showToast(session, "validation", title: "Enter your name", copy: "Guest name is required.") }
                else { go("guestConfirm") }
            }
            .padding(.top, 12)
            GlobalV11Notice(type: "info", title: "No login required", copy: "This public link only records RSVP. It does not grant access to the group.").padding(.top, 10)
        }
    }

    private var groupEmpty: some View {
        let t = GlobalScreenCatalog.templates.first { $0.id == entry.template } ?? GlobalScreenCatalog.templates[0]
        let name = session.createdTemplate == t.id ? (session.createdName ?? "Your \(t.name)") : "Your \(t.name)"
        let tab = entry.tab ?? "Pulse"
        return GlobalV11Scroll {
            switch tab {
            case "Pulse":
                GlobalV11Heading(title: name, sub: "\(t.name.uppercased()) · GET STARTED") { go("settings-settings") }
                GlobalV11Hero(art: t.art, kicker: "FIRST STEPS", title: t.pulse, copy: t.first)
                GlobalV11PrimaryButton(label: t.action) { session.sheetTitle = t.action; session.sheetKind = "record" }.padding(.top, 12)
                ForEach(Array(t.metrics.chunked(2).enumerated()), id: \.offset) { _, row in
                    HStack(spacing: 9) {
                        ForEach(row, id: \.self) { m in
                            let i = t.metrics.firstIndex(of: m) ?? 0
                            VStack(alignment: .leading, spacing: 4) {
                                Text(m).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                                Text(i == 0 ? (session.setupBudget.isEmpty ? "Not set" : "₹\(session.setupBudget)") : i == 1 ? "0" : "—")
                                    .font(.jakarta(20, weight: .bold)).foregroundStyle(GlobalV11Tokens.light)
                                Text(i == 0 ? "Set a target when ready" : i == 1 ? "Invite people" : "No records yet")
                                    .font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                            }
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(GlobalV11Tokens.card)
                            .overlay(RoundedRectangle(cornerRadius: 15).stroke(Color(hex: 0x34495F), lineWidth: 1))
                            .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                        }
                        if row.count == 1 { Color.clear.frame(maxWidth: .infinity) }
                    }
                    .padding(.top, 9)
                }
                Text("Next steps").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                GlobalV11RowList {
                    GlobalV11ListRow(title: "Invite people", desc: "Share access with the people involved") { go("inviteJoin") }
                    GlobalV11ListRow(title: "Add your first plan", desc: "Get organized with a task or activity") { session.sheetTitle = "Add task"; session.sheetKind = "record" }
                    GlobalV11ListRow(title: "Add budget or target", desc: "Optional; configure anytime") { session.sheetTitle = "Set budget"; session.sheetKind = "record" }
                }
            case "Moments", "Add":
                GlobalV11Heading(title: tab == "Add" ? "Make your next move." : "All parts of your moment.", sub: "\(t.name.uppercased()) · \(tab.uppercased())") { go("settings-settings") }
                GlobalV11Hero(art: t.art, kicker: "YOUR MOMENT", title: tab == "Add" ? "What would you like to add?" : "Start building your moment.", copy: tab == "Add" ? "Choose a record type to start." : "Open a module to add your first record.")
                Text(tab == "Add" ? "Quick Adds" : "Manage your Moment").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.top, 18).padding(.bottom, 9)
                GlobalV11RowList {
                    ForEach(Array(t.modules.enumerated()), id: \.offset) { _, mod in
                        GlobalV11ListRow(title: tab == "Add" ? mod.2 : mod.0, desc: tab == "Add" ? "Create a preview record" : "No records yet") {
                            session.sheetTitle = mod.2; session.sheetKind = "record"
                        }
                    }
                }
            case "Life":
                GlobalV11Heading(title: "Life together.", sub: "\(t.name.uppercased()) · LIFE") { go("settings-settings") }
                GlobalV11Centered(art: "clock", title: "Nothing on the timeline yet", copy: "Plans, reminders, announcements and recent activity will appear here as you start your Moment.") {
                    GlobalV11PrimaryButton(label: "Add a task") { session.sheetTitle = "Add task"; session.sheetKind = "record" }
                }
                if !session.localRecords.isEmpty {
                    Text("Preview activity").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                    GlobalV11RowList {
                        ForEach(Array(session.localRecords.enumerated()), id: \.offset) { _, rec in
                            GlobalV11ListRow(title: rec.1, desc: rec.0) {
                                showToast(session, "info", title: "Local preview record", copy: "No backend record was created.")
                            }
                        }
                    }
                }
                Text("Upcoming").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                Text("No scheduled activities.").font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.muted)
                    .padding(13).frame(maxWidth: .infinity, alignment: .leading)
                    .background(GlobalV11Tokens.card).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            default:
                GlobalV11Heading(title: "Your story.", sub: "GROUP · MEMORY") { go("settings-settings") }
                GlobalV11Centered(art: "memory", title: "No memories yet", copy: "Add a photo note, milestone or shared memory when the moment happens.") {
                    GlobalV11PrimaryButton(label: "Add a memory") { session.sheetTitle = "Add memory"; session.sheetKind = "record" }
                }
                if t.family == "Shared Living" {
                    Text("Week and month comparisons").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                    GlobalV11Notice(type: "info", title: "Not enough history", copy: "Complete two comparable periods before showing changes.")
                }
                Text("Saved stories").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                Text("Stories will become available from recorded activity.").font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.muted)
                    .padding(13).frame(maxWidth: .infinity, alignment: .leading)
                    .background(GlobalV11Tokens.card).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
        }
    }

    private var appState: some View {
        let key = entry.state ?? ""
        return Group {
            switch key {
            case "splash":
                VStack(spacing: 16) {
                    Spacer()
                    Image("MomentraLogo").resizable().scaledToFit().frame(maxWidth: 240, maxHeight: 160).accessibilityLabel("Momentra")
                    GlobalV11Spinner()
                    Text("Opening your workspace securely…").font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.muted)
                    if preview { GlobalV11PrimaryButton(label: "Continue to welcome", kind: .ghost) { go("welcome") }.padding(24) }
                    Spacer()
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(GlobalV11Tokens.phoneBg)
            case "loadPersonal", "loadGroup", "loadBusiness":
                GlobalV11Scroll {
                    GlobalV11Heading(title: "Pulse", sub: "\((entry.ctx ?? "Group").uppercased()) · LOADING")
                    GlobalV11Skeleton()
                    GlobalV11PrimaryButton(label: "Finish loading", kind: .secondary) { go("noGroups") }.padding(.top, 12)
                }
            case "refresh", "saving", "upload", "sync", "queued":
                GlobalV11Scroll {
                    GlobalV11Heading(title: entry.title, sub: "APP STATUS")
                    if key == "refresh" {
                        GlobalV11Notice(type: "info", title: "Refreshing…", copy: "Last visible records remain available.")
                        VStack(alignment: .leading, spacing: 4) {
                            Text("CACHED GROUP SUMMARY").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                            Text("Your Group Moments").font(.jakarta(17, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
                            Text("Showing last available view.").font(.jakarta(13)).foregroundStyle(GlobalV11Tokens.muted)
                        }
                        .padding(13).background(GlobalV11Tokens.card).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous)).padding(.top, 12)
                        GlobalV11PrimaryButton(label: entry.cta ?? "Continue") { go("noGroups"); showToast(session, "success", title: "Preview complete", copy: "No backend action was performed.") }.padding(.top, 12)
                        GlobalV11PrimaryButton(label: "Cancel preview", kind: .secondary) { go("noGroups") }
                    } else {
                        GlobalV11Centered(art: key == "upload" ? "document" : key == "queued" ? "clock" : "plan", title: entry.copy ?? "", copy: key == "saving" ? "Don’t close this screen until the local preview finishes." : key == "upload" ? "A determinate bar comes from actual file progress in production." : key == "sync" ? "Checking changes that were queued while offline." : "This change is not posted yet. It will be checked when connectivity returns.") {
                            if key == "saving" || key == "sync" { GlobalV11Spinner() }
                            if key == "upload" || key == "sync" { GlobalV11Progress(fraction: session.progress, label: "\(Int(session.progress * 100))%") }
                            if key == "queued" {
                                VStack(alignment: .leading) {
                                    Text("1 change awaiting sync").fontWeight(.bold).foregroundStyle(GlobalV11Tokens.text)
                                    Text("No confirmed record yet").font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.muted)
                                }
                                .padding(13).background(GlobalV11Tokens.card).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            }
                            GlobalV11PrimaryButton(label: entry.cta ?? "Continue") {
                                if key == "upload" || key == "sync" {
                                    session.progress = 1
                                    showToast(session, key == "sync" ? "syncSuccess" : "upload")
                                } else if key == "queued" { go("state-sync") }
                                else { go("noGroups"); showToast(session, "success", title: "Preview complete", copy: "No backend action was performed.") }
                            }
                            GlobalV11PrimaryButton(label: "Cancel preview", kind: .secondary) { go("noGroups") }
                        }
                    }
                }
            case "notifications":
                GlobalV11Scroll {
                    GlobalV11Heading(title: "Notifications", sub: "APP · UPDATES")
                    GlobalV11Notice(type: "purple", title: "IMPORTANT ANNOUNCEMENT · NEW", copy: "Workshop tracks are ready · Team Offsite", dismissible: true)
                    Text("Today").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                    GlobalV11RowList {
                        GlobalV11ListRow(title: "Team Offsite · Announcement", desc: "Check your agenda before departure.") { session.sheetTitle = "Workshop tracks are ready"; session.sheetKind = "generic" }
                        GlobalV11ListRow(title: "Flat 4B · Bill reminder", desc: "Rent due tomorrow.") { go("empty-plan") }
                        GlobalV11ListRow(title: "Trip · Invitation", desc: "You have an invitation pending.") { go("invitePreview") }
                        GlobalV11ListRow(title: "Account · Security", desc: "Review your sign-in preferences.") { go("settings-security") }
                    }
                    GlobalV11PrimaryButton(label: "Mark all read") { go("state-noNotifications"); showToast(session, "success", title: "Notifications marked read", copy: "Demo only.") }.padding(.top, 12)
                    GlobalV11PrimaryButton(label: "Notification settings", kind: .secondary) { go("settings-notificationSettings") }.padding(.top, 8)
                }
            case "validation":
                GlobalV11Scroll {
                    GlobalV11Heading(title: "Add expense", sub: "FORM VALIDATION")
                    GlobalV11Notice(type: "error", title: "Review required information", copy: "Correct the description and amount before saving.")
                    GlobalV11Field(label: "Description", value: $session.recordDesc, placeholder: "What was it for?", error: "Enter an expense description.").padding(.top, 10)
                    GlobalV11Field(label: "Amount", value: Binding(get: { session.recordAmount.isEmpty ? "0" : session.recordAmount }, set: { session.recordAmount = $0 }), error: "Amount must be greater than zero.").padding(.top, 10)
                    GlobalV11PrimaryButton(label: "Save") { showToast(session, "validation") }.padding(.top, 12)
                }
            case "syncConflict":
                GlobalV11Scroll {
                    GlobalV11Heading(title: "Review conflict", sub: "CHANGES NEED REVIEW")
                    GlobalV11Notice(type: "warn", title: "Two versions detected", copy: "Compare your draft with the updated record; choose deliberately.")
                    conflictCard("YOUR DRAFT", "Dinner expense · ₹1,250", "Local pending change")
                    conflictCard("LATEST VERSION", "Dinner expense · ₹1,500", "Other member updated the amount")
                    GlobalV11PrimaryButton(label: "Review latest version") { showToast(session, "info", title: "Latest version selected", copy: "Demo record only.") }.padding(.top, 12)
                    GlobalV11PrimaryButton(label: "Keep draft for review", kind: .secondary) { showToast(session, "warning", title: "Draft retained", copy: "No record overwritten.") }.padding(.top, 8)
                }
            case "partial":
                GlobalV11Scroll {
                    GlobalV11Heading(title: "Some details are unavailable", sub: "APP · PARTIAL DATA")
                    GlobalV11Notice(type: "warn", title: "Could not load every section", copy: "Showing available demo details. Money values remain unavailable.")
                    conflictCard("AVAILABLE", "Your plans", "2 demo tasks")
                    conflictCard("UNAVAILABLE", "Money summary", "Retry to load the balance; no amount is assumed.")
                    GlobalV11PrimaryButton(label: "Retry missing details") { go("state-loadGroup") }.padding(.top, 12)
                    GlobalV11PrimaryButton(label: "Back", kind: .secondary) { go("noGroups") }.padding(.top, 8)
                }
            case "discard", "delete", "logout":
                GlobalV11Scroll {
                    GlobalV11Heading(title: entry.title, sub: "CONFIRMATION")
                    GlobalV11Hero(art: "document", kicker: "CONFIRM", title: entry.copy ?? "", copy: key == "logout" ? "Your protected workspace will close." : key == "delete" ? "This removes only the preview draft." : "Your unsaved changes will be lost.", dark: true)
                    GlobalV11PrimaryButton(label: entry.cta ?? "Cancel", kind: .secondary) { go("noGroups") }.padding(.top, 12)
                    GlobalV11PrimaryButton(label: key == "logout" ? (preview ? "Sign out in preview" : "Sign out") : key == "delete" ? "Delete demo draft" : "Discard draft", kind: .danger) {
                        if key == "logout" {
                            if !preview { onSignOut?() }
                            go("welcome")
                            showToast(session, "info", title: "Signed out", copy: preview ? "No live session changed." : "Signed out of Momentra.")
                        } else {
                            go("noGroups")
                            showToast(session, "deleted")
                        }
                    }
                    .padding(.top, 8)
                }
            case "saveFailed":
                GlobalV11Scroll {
                    GlobalV11Heading(title: "Couldn’t save", sub: "APP · RETRY")
                    GlobalV11Notice(type: "error", title: "Your changes weren’t saved", copy: "The draft stays here so you can try again without re-entering it.")
                    GlobalV11Field(label: "Description", value: Binding(get: { session.recordDesc.isEmpty ? "Shared groceries" : session.recordDesc }, set: { session.recordDesc = $0 })).padding(.top, 10)
                    GlobalV11Field(label: "Amount", value: Binding(get: { session.recordAmount.isEmpty ? "850" : session.recordAmount }, set: { session.recordAmount = $0 })).padding(.top, 10)
                    GlobalV11PrimaryButton(label: "Retry save") { showToast(session, "error") }.padding(.top, 12)
                    GlobalV11PrimaryButton(label: "Keep draft", kind: .secondary) { go("groupDraft") }.padding(.top, 8)
                }
            case "deviceLock":
                GlobalV11Scroll {
                    GlobalV11Centered(art: "secure", title: "Welcome back", copy: preview ? "Preview your PIN or biometric unlock screen. No actual device authorization is requested." : "Enter your PIN to continue.") {
                        if !preview {
                            GlobalV11Field(label: "PIN", value: $session.pin, password: true)
                            GlobalV11PrimaryButton(label: "Unlock") { onUnlockPin(session.pin) }
                            if biometricAvailable { GlobalV11PrimaryButton(label: "Use biometric", kind: .secondary) { onUnlockPin(session.pin) } }
                            if let productionError, !productionError.isEmpty {
                                Text(productionError).foregroundStyle(GlobalV11Tokens.error)
                            }
                        } else {
                            GlobalV11PrimaryButton(label: "Simulate unlock") { go("authSuccess") }
                            GlobalV11PrimaryButton(label: "Sign in with email", kind: .secondary) { go("signin") }
                        }
                    }
                }
            default:
                genericState(key)
            }
        }
    }

    private func conflictCard(_ kicker: String, _ title: String, _ copy: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(kicker).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
            Text(title).font(.jakarta(17, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
            Text(copy).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
        }
        .padding(13)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(GlobalV11Tokens.card)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.top, 8)
    }

    private func genericState(_ key: String) -> some View {
        let copy: String = [
            "offline": "Your last available view may be out of date. Changes can be queued only if supported.",
            "noResults": "Try a different query or clear your filters.",
            "noNotifications": "You’ll see invitations, activity updates and reminders here.",
            "permission": "We need permission only when you choose a feature that requires it. Manual entry is still available.",
            "readOnly": "Your role can view this Moment but cannot add or modify records here.",
            "restricted": "Ask your organizer or workspace administrator for access.",
            "notFound": "This record may have been moved, deleted or no longer be visible to you.",
            "archived": "Your history is available, but adding new activity is disabled.",
            "completed": "Your completed Moment is ready to revisit in Memory.",
            "networkError": "Check your connection. Your input will remain available.",
            "serverError": "Try again. Your draft is retained where possible.",
            "maintenance": "The service is temporarily unavailable. Check again later.",
            "updateAvailable": "Update when convenient. You can continue with this compatible version.",
            "updateRequired": "A compatible version is needed to continue safely.",
        ][key] ?? entry.functionalRule
        let art = entry.art == "warning" ? "secure" : entry.art == "logo" ? "people" : (entry.art ?? "people")
        return GlobalV11Scroll {
            GlobalV11Centered(art: art, title: entry.copy ?? "", copy: copy) {
                GlobalV11PrimaryButton(label: entry.cta ?? "Continue") {
                    switch key {
                    case "offline": go("state-sync")
                    case "noResults": go("noGroups")
                    case "noNotifications": go("settings-notificationSettings")
                    case "permission": go("settings-security")
                    case "readOnly", "restricted", "updateAvailable": go("noGroups")
                    case "notFound":
                        if let prev = session.history.popLast() { session.screenId = prev }
                    case "archived", "completed": go("noGroups-Memory")
                    case "networkError", "serverError": go("state-loadGroup")
                    case "maintenance": showToast(session, "info", title: "Still unavailable", copy: "This is a maintenance preview.")
                    case "updateRequired": showToast(session, "info", title: "Update preview", copy: "No store link opened.")
                    default: go("noGroups")
                    }
                }
                GlobalV11PrimaryButton(label: "Return to preview", kind: .ghost) { go("noGroups") }
            }
        }
    }

    private var toasts: some View {
        GlobalV11Scroll {
            GlobalV11Heading(title: "In-the-moment feedback", sub: "GLOBAL · TOASTS")
            GlobalV11Notice(type: "info", title: "Tap any state", copy: "Each toast appears on the phone and uses its own duration, tone and action.")
            ForEach(Array(GlobalV11ToastTypes.all.chunked(2).enumerated()), id: \.offset) { _, row in
                HStack(spacing: 8) {
                    ForEach(row) { spec in
                        Button {
                            session.toast = spec
                        } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(spec.label).font(.jakarta(12, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
                                Text(spec.title).font(.jakarta(10)).foregroundStyle(GlobalV11Tokens.muted)
                            }
                            .padding(10)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Color(hex: 0x18283A))
                            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: 0x334A60), lineWidth: 1))
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                    if row.count == 1 { Color.clear.frame(maxWidth: .infinity) }
                }
                .padding(.top, 8)
            }
            Text("Actions").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
            GlobalV11PrimaryButton(label: "Dismiss active toast", kind: .secondary) { session.toast = nil }
        }
    }

    @State private var dismissedBanners: Set<String> = []

    private var banners: some View {
        GlobalV11Scroll {
            GlobalV11Heading(title: "Notices & updates", sub: "GLOBAL · BANNERS")
            ForEach([
                ("purple", "IMPORTANT ANNOUNCEMENT · NEW", "Workshop tracks are ready. Check the agenda."),
                ("info", "Information", "You can add a guest without creating a member account."),
                ("warn", "Budget nearly used", "Review planned and recorded commitments."),
                ("error", "Save failed", "Your draft is retained. Retry when ready."),
                ("info", "Offline mode", "Displaying your last available view."),
                ("purple", "Pending approval", "Your join request is waiting for the organizer."),
            ], id: \.1) { type, title, copy in
                if !dismissedBanners.contains(title) {
                    GlobalV11Notice(type: type, title: title, copy: copy, dismissible: true) { dismissedBanners.insert(title) }
                        .padding(.bottom, 8)
                }
            }
            GlobalV11PrimaryButton(label: "Reset banner examples", kind: .secondary) { dismissedBanners = []; session.bannerReset += 1 }
        }
    }

    private var dialog: some View {
        GlobalV11Scroll {
            GlobalV11Heading(title: "Confirm important actions", sub: "GLOBAL · FEEDBACK")
            GlobalV11RowList {
                GlobalV11ListRow(title: "Discard unsaved draft", desc: "Confirmation required", icon: "trash") { go("state-discard") }
                GlobalV11ListRow(title: "Delete draft", desc: "Destructive confirmation", tone: "red", icon: "trash") { go("state-delete") }
                GlobalV11ListRow(title: "Sign out", desc: "Protected account access", icon: "logout") { go("state-logout") }
                GlobalV11ListRow(title: "Undo task completion", desc: "Reversible action", tone: "mint", icon: "check") {}
            }
        }
    }

    private var settings: some View {
        let k = entry.setting ?? "settings"
        let initials = session.name.split(separator: " ").compactMap { $0.first }.prefix(2).map { String($0).uppercased() }.joined()
        return GlobalV11Scroll {
            switch k {
            case "settings":
                GlobalV11Heading(title: "Settings", sub: "GLOBAL · APP & ACCOUNT")
                Button { go("settings-profile") } label: {
                    HStack {
                        Text(initials.isEmpty ? "M" : initials)
                            .font(.jakarta(19, weight: .bold))
                            .foregroundStyle(GlobalV11Tokens.ink)
                            .frame(width: 54, height: 54)
                            .background(GlobalV11Tokens.gold)
                            .clipShape(Circle())
                        VStack(alignment: .leading) {
                            Text(session.name.isEmpty ? "Your profile" : session.name).font(.jakarta(17, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
                            Text(session.email.isEmpty ? "—" : session.email).font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.muted)
                        }
                        Spacer()
                        Text("›").foregroundStyle(GlobalV11Tokens.muted)
                    }
                    .padding(14)
                    .background(GlobalV11Tokens.userCardBrush)
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: 0x7B5133), lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)
                section("YOUR ACCOUNT")
                GlobalV11RowList {
                    GlobalV11ListRow(title: "Profile & account", desc: "Personal details and sign-in") { go("settings-profile") }
                    GlobalV11ListRow(title: "Language & region", desc: "Currency, country and time zone") { go("settings-preferences") }
                    GlobalV11ListRow(title: "Appearance & accessibility", desc: "Display, text size and motion") { go("settings-appearance") }
                }
                section("PRIVACY & COMMUNICATION")
                GlobalV11RowList {
                    GlobalV11ListRow(title: "Privacy & security", desc: "App lock, hide balances and sessions") { go("settings-security") }
                    GlobalV11ListRow(title: "Notifications", desc: "Reminders and announcements") { go("settings-notificationSettings") }
                    GlobalV11ListRow(title: "Connected services", desc: "Consent and integrations") { go("settings-connections") }
                    GlobalV11ListRow(title: "Data & privacy", desc: "Export and account data") { go("settings-data") }
                }
                section("WORKSPACE & SUPPORT")
                GlobalV11RowList {
                    GlobalV11ListRow(title: "Context / workspace settings", desc: "Open the settings for your active context", tone: "mint", icon: "settings") { session.sheetTitle = "Workspace settings"; session.sheetKind = "generic" }
                    GlobalV11ListRow(title: "Help & support", desc: "FAQs and product information", icon: "help") { go("settings-help") }
                    if preview {
                        GlobalV11ListRow(title: "Welcome & onboarding", desc: "Preview login and first-time setup", tone: "mint", icon: "profile") { go("welcome") }
                        GlobalV11ListRow(title: "Group empty states", desc: "Preview an account with no Group Moments", tone: "mint", icon: "people") { go("noGroups") }
                        GlobalV11ListRow(title: "App states & toasts", desc: "Browse the complete screen library", tone: "mint", icon: "moments") { onCloseGallery?() }
                    }
                    GlobalV11ListRow(title: "Sign out", desc: "Close the current session", tone: "red", icon: "logout") { go("state-logout") }
                }
                if !preview {
                    GlobalV11PrimaryButton(label: "Return to workspace", kind: .secondary) { if let onCloseGallery { onCloseGallery() } }.padding(.top, 12)
                }
                Text("Momentra · Global V1.1").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted).padding(.top, 8)
            case "profile":
                GlobalV11Heading(title: "Profile & account", sub: "GLOBAL · SETTINGS")
                GlobalV11Field(label: "Display name", value: $session.name)
                GlobalV11Field(label: "Email", value: $session.email).padding(.top, 10)
                GlobalV11PrimaryButton(label: "Save profile") { go("settings-settings"); showToast(session, "success", title: "Preferences saved", copy: "Local preview settings updated.") }.padding(.top, 12)
                Text("Sign in").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                GlobalV11RowList {
                    GlobalV11ListRow(title: "Change password", desc: "Password reset") { go("forgot") }
                    GlobalV11ListRow(title: "Manage session", desc: "Session expiration") { go("authExpired") }
                }
            case "preferences":
                GlobalV11Heading(title: "Language & region", sub: "GLOBAL · SETTINGS")
                GlobalV11SelectRow(label: "Country", value: session.country, options: ["India", "United States", "United Kingdom", "Germany", "Australia", "Other"]) { session.country = $0 }
                GlobalV11SelectRow(label: "Currency", value: session.currency, options: ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "AED", "SGD"]) { session.currency = $0 }
                GlobalV11SelectRow(label: "Time zone", value: session.timezone, options: ["Asia/Kolkata", "UTC", "America/New_York", "Europe/London", "Europe/Berlin", "Australia/Sydney"]) { session.timezone = $0 }
                GlobalV11SelectRow(label: "Language", value: session.language, options: ["English", "Hindi", "Telugu", "German"]) { session.language = $0 }
                GlobalV11Notice(type: "info", title: "Currency preference", copy: "Existing records keep their original currency; this preview does not convert balances.")
                GlobalV11PrimaryButton(label: "Save preferences") { go("settings-settings"); showToast(session, "success", title: "Preferences saved", copy: "Local preview settings updated.") }.padding(.top, 12)
            case "appearance":
                GlobalV11Heading(title: "Appearance & accessibility", sub: "GLOBAL · SETTINGS")
                VStack(alignment: .leading) {
                    Text("GLOBAL COLORS").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                    HStack(spacing: 8) {
                        colorChip("Personal", GlobalV11Tokens.personal)
                        colorChip("Group", GlobalV11Tokens.group)
                        colorChip("Business", GlobalV11Tokens.business)
                        colorChip("Global", GlobalV11Tokens.gold)
                    }
                    .padding(.top, 10)
                }
                .padding(13).background(GlobalV11Tokens.card).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                Text("Accessibility").font(.jakarta(16, weight: .bold)).foregroundStyle(GlobalV11Tokens.text).padding(.vertical, 9)
                GlobalV11RowList {
                    GlobalV11ToggleRow(title: "Larger text", desc: "Increase preview content text", checked: session.large) { session.large.toggle() }
                    GlobalV11ToggleRow(title: "Reduce motion", desc: "Disable transitions and skeleton animation", checked: session.motion) { session.motion.toggle() }
                    GlobalV11ToggleRow(title: "Higher contrast", desc: "Brighten supporting copy", checked: session.contrast) { session.contrast.toggle() }
                }
            case "security":
                GlobalV11Heading(title: "Privacy & security", sub: "GLOBAL · SETTINGS")
                GlobalV11Notice(type: "info", title: preview ? "Preview only" : "Device security", copy: preview ? "Real device lock, session and biometric checks need backend and OS support." : "PIN unlock uses the local device PIN when app lock is enabled.")
                GlobalV11RowList {
                    GlobalV11ToggleRow(title: "Hide balances", desc: "Mask balances in production", checked: session.hideBalances) { session.hideBalances.toggle() }
                    GlobalV11ToggleRow(title: "Biometric unlock", desc: preview ? "Preference preview" : "Uses OS biometric when available", checked: session.biometric) { session.biometric.toggle() }
                    GlobalV11ToggleRow(title: "App lock PIN", desc: preview ? "Preference preview" : "Local PIN lock", checked: session.pinPref) { session.pinPref.toggle() }
                    GlobalV11ListRow(title: "Preview locked screen", desc: "See secure unlock state", tone: "mint", icon: "lock") { go("state-deviceLock") }
                    GlobalV11ListRow(title: "Session expired state", desc: "See re-authentication recovery", tone: "mint", icon: "clock") { go("authExpired") }
                }
                .padding(.top, 10)
            case "notificationSettings":
                GlobalV11Heading(title: "Notifications", sub: "GLOBAL · SETTINGS")
                GlobalV11RowList {
                    GlobalV11ToggleRow(title: "Notifications", desc: "Manage app notifications", checked: session.notifications) { session.notifications.toggle() }
                    GlobalV11ToggleRow(title: "Personal reminders", desc: "Bills, tasks and wellbeing", checked: session.personalReminders) { session.personalReminders.toggle() }
                    GlobalV11ToggleRow(title: "Group announcements", desc: "Invites, reminders and updates", checked: session.groupUpdates) { session.groupUpdates.toggle() }
                    GlobalV11ToggleRow(title: "Business alerts", desc: "Approvals, payment and operations", checked: session.businessAlerts) { session.businessAlerts.toggle() }
                    GlobalV11ToggleRow(title: "Quiet hours", desc: "Suppress non-critical reminders", checked: session.quietHours) { session.quietHours.toggle() }
                }
                GlobalV11PrimaryButton(label: "Preview notifications", kind: .secondary) { go("state-notifications") }.padding(.top, 12)
            case "connections":
                GlobalV11Heading(title: "Connected services", sub: "GLOBAL · SETTINGS")
                GlobalV11Hero(art: "secure", kicker: "YOUR CONSENT", title: "Connect only when ready.", copy: "Manual entry is the v1 baseline. Integrations are future preview.", dark: true)
                GlobalV11RowList {
                    ForEach(["Google Calendar", "Gmail", "Device fitness", "Payment provider"], id: \.self) { x in
                        GlobalV11ListRow(title: x, desc: "Not connected · integration preview") { session.sheetTitle = x; session.sheetKind = "generic" }
                    }
                }
                .padding(.top, 12)
            case "data":
                GlobalV11Heading(title: "Data & privacy", sub: "GLOBAL · SETTINGS")
                GlobalV11RowList {
                    GlobalV11ListRow(title: "Export preview preferences", desc: "Download local preferences JSON") { showToast(session, "success", title: "Preview export generated", copy: "Contains only your local demo preferences.") }
                    GlobalV11ToggleRow(title: "Optional analytics preference", desc: "No analytics data is transmitted here", checked: session.analytics) { session.analytics.toggle() }
                    GlobalV11ListRow(title: "Privacy notice", desc: "Preview data use and ownership") { session.sheetTitle = "Privacy notice"; session.sheetKind = "generic" }
                    GlobalV11ListRow(title: "Delete account preview", desc: "Review destructive confirmation") { session.sheetTitle = "Delete account preview"; session.sheetKind = "deleteAccount" }
                }
            default:
                GlobalV11Heading(title: "Help & support", sub: "GLOBAL · SETTINGS")
                GlobalV11Hero(art: "people", kicker: "WE’RE HERE", title: "How can we help?", copy: "Explore the prototype or find the right settings.", dark: true)
                GlobalV11RowList {
                    GlobalV11ListRow(title: "How Group works", desc: "Create or join a Moment") { go("noGroups") }
                    GlobalV11ListRow(title: "Troubleshooting states", desc: "Preview connection and error recovery") { go("state-networkError") }
                    GlobalV11ListRow(title: "Contact support", desc: "Preview only; no external message") { session.sheetTitle = "Contact support"; session.sheetKind = "generic" }
                    GlobalV11ListRow(title: "Terms & privacy", desc: "Preview policy information") { go("settings-data") }
                }
                .padding(.top, 12)
            }
        }
    }

    private func section(_ title: String) -> some View {
        Text(title).font(.jakarta(11)).tracking(1.2).foregroundStyle(GlobalV11Tokens.settingLabel).padding(.top, 19).padding(.bottom, 7)
    }

    private func colorChip(_ name: String, _ color: Color) -> some View {
        VStack {
            RoundedRectangle(cornerRadius: 10).fill(color).frame(height: 42)
            Text(name).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
        }
        .frame(maxWidth: .infinity)
    }
}