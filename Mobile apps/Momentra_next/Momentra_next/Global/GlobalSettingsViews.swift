import SwiftUI

enum GlobalSettingsPage: String, CaseIterable, Identifiable {
    case hub, profile, preferences, appearance, security, notifications, connections, data, help
    var id: String { rawValue }
}

struct GlobalSettingsHostView: View {
    @Binding var page: GlobalSettingsPage
    let displayName: String
    let email: String
    @Binding var appLockEnabled: Bool
    @Binding var hideBalances: Bool
    var onBack: () -> Void
    var onSignOut: () -> Void

    var body: some View {
        MomentraCanvas {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    switch page {
                    case .hub:
                        Text("SETTINGS").font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                        Text("Global · App & account").font(.system(size: 24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                        row("Profile & account", "Personal details and sign-in") { page = .profile }
                        row("Language & region", "Currency, country and time zone") { page = .preferences }
                        row("Appearance & accessibility", "Display, text size and motion") { page = .appearance }
                        row("Privacy & security", "App lock and sessions") { page = .security }
                        row("Notifications", "Reminders and announcements") { page = .notifications }
                        row("Connected services", "Consent and integrations") { page = .connections }
                        row("Data & privacy", "Export and deletion") { page = .data }
                        row("Help & support", "Guides and contact") { page = .help }
                        MomentraPrimaryButton(title: "Close settings", accent: MomentraTokens.globalPrimary, action: onBack)
                    case .security:
                        Text("Privacy & security").font(.system(size: 24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                        Toggle("App lock", isOn: $appLockEnabled).tint(MomentraTokens.globalPrimary)
                        Toggle("Hide balances on Pulse", isOn: $hideBalances).tint(MomentraTokens.globalPrimary)
                        MomentraSecondaryButton(title: "Sign out", action: onSignOut)
                        MomentraTertiaryButton(title: "Back") { page = .hub }
                    default:
                        Text(page.rawValue.capitalized).font(.system(size: 24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                        Text(displayName.isEmpty ? "Your profile" : displayName).foregroundStyle(MomentraTokens.muted)
                        Text(email).foregroundStyle(MomentraTokens.muted)
                        MomentraTertiaryButton(title: "Back") { page = .hub }
                    }
                }
                .padding(20)
            }
        }
        .momentraTheme(.global)
    }

    private func row(_ title: String, _ subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.system(size: 15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    Text(subtitle).font(.system(size: 12)).foregroundStyle(MomentraTokens.muted)
                }
                Spacer()
                Text("›").foregroundStyle(MomentraTokens.muted)
            }
            .padding(14)
            .background(MomentraTokens.card)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct GlobalAppStateView: View {
    let entry: GlobalAppStateEntry
    var onAction: () -> Void

    var body: some View {
        MomentraCanvas {
            VStack(alignment: .leading, spacing: 14) {
                Text("APP STATUS").font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                Text(entry.title).font(.system(size: 24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                Text(entry.subtitle).font(.system(size: 16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                Text(entry.rule).font(.system(size: 14)).foregroundStyle(MomentraTokens.muted)
                MomentraPrimaryButton(title: entry.action, accent: MomentraTokens.globalPrimary, action: onAction)
                Text("Locator: state-\(entry.id) · Global App States V1.4")
                    .font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                Spacer()
            }
            .padding(20)
        }
        .momentraTheme(.global)
    }
}

struct GlobalSignedOutHostView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var route = "splash"
    @State private var fullName = ""
    @State private var confirmPassword = ""
    @State private var consent = false
    @State private var localError: String?

    var body: some View {
        Group {
            switch route {
            case "splash":
                MomentraCanvas {
                    VStack {
                        Image("MomentraLogo").resizable().scaledToFit().frame(maxWidth: 240).frame(height: 100)
                        Text("TOGETHER · FORWARD").font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                    }
                }
                .task {
                    try? await Task.sleep(nanoseconds: 900_000_000)
                    route = "welcome"
                }
            case "welcome":
                GlobalWelcomeView(
                    onDiscover: { route = "discover" },
                    onCreateAccount: { route = "signup" },
                    onSignIn: { route = "signin" }
                )
            case "discover":
                // Tour pages reuse existing onboarding copy via simple pager placeholder
                GlobalAuthMessageView(
                    title: "Discover Momentra",
                    bodyText: "Tour pages match Global App States V1.4 tourCopy on Android OnboardingTourScreen.",
                    primary: ("Continue to welcome", { route = "welcome" }),
                    secondary: ("Sign in", { route = "signin" })
                )
            case "signup":
                GlobalSignUpView(
                    fullName: $fullName,
                    email: $auth.emailInput,
                    password: $auth.passwordInput,
                    confirmPassword: $confirmPassword,
                    consent: $consent,
                    error: localError ?? auth.error,
                    onSubmit: {
                        localError = validateSignUp()
                        if localError == nil {
                            Task { await auth.signUp(fullName: fullName, email: auth.emailInput, password: auth.passwordInput) }
                            route = "verify"
                        }
                    },
                    onSignIn: { route = "signin" }
                )
            case "verify":
                GlobalAuthMessageView(
                    title: "Check your inbox",
                    bodyText: "A verification link would be sent to \(auth.emailInput.isEmpty ? "your email" : auth.emailInput).",
                    primary: ("I’ve verified my email", { route = "signin" }),
                    secondary: ("Change email", { route = "signup" })
                )
            case "forgot":
                GlobalForgotPasswordView(
                    email: $auth.emailInput,
                    onSubmit: {
                        Task { await auth.sendPasswordReset(email: auth.emailInput) }
                        route = "resetSent"
                    },
                    onBack: { route = "signin" }
                )
            case "resetSent":
                GlobalAuthMessageView(
                    title: "Check your email",
                    bodyText: "If an account exists, a reset link would arrive. This does not reveal whether the address is registered.",
                    primary: ("Back to sign in", { route = "signin" })
                )
            default:
                SignInView(
                    onForgotPassword: { route = "forgot" },
                    onCreateAccount: { route = "signup" }
                )
            }
        }
    }

    private func validateSignUp() -> String? {
        if fullName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return "Enter your name." }
        if auth.emailInput.isEmpty { return "Enter your email." }
        if auth.passwordInput.count < 8 { return "Password must be at least 8 characters." }
        if auth.passwordInput != confirmPassword { return "Passwords do not match." }
        if !consent { return "Please accept the terms to continue." }
        return nil
    }
}
