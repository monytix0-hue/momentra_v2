import SwiftUI

struct MomentraRootView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var settingsPage: GlobalSettingsPage = .hub
    @State private var showSettings = false
    @AppStorage("nxt02_app_lock") private var appLockEnabled = false
    @AppStorage("nxt02_hide_balances") private var hideBalances = false
    @AppStorage("nxt02_local_pin") private var localPin = ""
    @State private var locked = false
    @State private var pinInput = ""
    @State private var pinError: String?

    var body: some View {
        Group {
            switch auth.phase {
            case .checkingSession, .authenticating, .authenticatedBootstrapping:
                ZStack {
                    MomentraTokens.canvas.ignoresSafeArea()
                    ProgressView()
                        .tint(MomentraTokens.globalPrimary)
                }
            case .signedOut:
                GlobalSignedOutHostView()
            case .bootstrapFailed:
                BootstrapFailedView(
                    message: auth.error ?? "Bootstrap unavailable",
                    onRetry: { Task { await auth.retryBootstrap() } },
                    onSignOut: { auth.signOut() }
                )
            case .authenticatedNeedsSetup:
                GlobalAuthMessageView(
                    title: "You’re signed in",
                    bodyText: "Continue through profile, region, starting context, notifications and optional PIN (Android hosts the full step compositions; iOS mirrors the Global contract).",
                    primary: ("Enter Momentra", {
                        auth.completeFirstUseSetup()
                        if appLockEnabled && !localPin.isEmpty {
                            locked = true
                        }
                    })
                )
            case .authenticated:
                if locked {
                    GlobalDeviceLockView(
                        pin: $pinInput,
                        error: pinError,
                        onUnlock: {
                            if pinInput == localPin {
                                locked = false
                                pinError = nil
                                pinInput = ""
                            } else {
                                pinError = "Incorrect PIN"
                            }
                        }
                    )
                } else if showSettings {
                    GlobalSettingsHostView(
                        page: $settingsPage,
                        displayName: auth.identity?.displayName ?? "",
                        email: auth.identity?.email ?? auth.emailInput,
                        appLockEnabled: $appLockEnabled,
                        hideBalances: $hideBalances,
                        onBack: { showSettings = false },
                        onSignOut: { auth.signOut() }
                    )
                } else {
                    RootShellView(
                        identity: auth.identity,
                        onSignOut: { auth.signOut() },
                        onOpenSettings: {
                            settingsPage = .hub
                            showSettings = true
                        }
                    )
                    .onAppear {
                        if appLockEnabled && !localPin.isEmpty {
                            locked = true
                        }
                    }
                }
            }
        }
    }
}
