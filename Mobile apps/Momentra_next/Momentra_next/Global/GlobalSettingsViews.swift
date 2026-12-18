import SwiftUI
import UIKit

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
        ZStack {
            UnifiedObsidian.canvas.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    switch page {
                    case .hub:
                        Text("SETTINGS").font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                        Text("App & account").font(.system(size: 24, weight: .bold)).foregroundStyle(MomentraTokens.text)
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
            .background(UnifiedObsidian.raised)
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
    @AppStorage("nxt02_tour_version") private var tourVersion = 0

    var body: some View {
        GlobalV11Host(
            initialId: tourVersion > 0 ? "welcome" : "state-splash",
            preview: false,
            productionEmail: auth.emailInput,
            productionPassword: auth.passwordInput,
            productionError: auth.error,
            onEmail: { auth.emailInput = $0 },
            onPassword: { auth.passwordInput = $0 },
            onEmailSignIn: { Task { await auth.signInEmail() } },
            onGoogle: {
                Task {
                    if let presenter = topPresenter() {
                        await auth.signInGoogle(presenting: presenter)
                    }
                }
            },
            onApple: {
                Task { await auth.signInApple() }
            },
            onSignUp: { name, email, password in
                Task { await auth.signUp(fullName: name, email: email, password: password) }
            },
            onSendReset: { email in
                Task { await auth.sendPasswordReset(email: email) }
            }
        )
        .onAppear {
            if tourVersion == 0 { tourVersion = 1 }
        }
    }

    private func topPresenter() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap(\.windows).first { $0.isKeyWindow }
        var top = window?.rootViewController
        while let presented = top?.presentedViewController {
            top = presented
        }
        return top
    }
}
