import SwiftUI

struct MomentraRootView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var showSettings = false
    @AppStorage("nxt02_app_lock") private var appLockEnabled = false
    @AppStorage("nxt02_hide_balances") private var hideBalances = false
    @AppStorage("nxt02_local_pin") private var localPin = ""
    @State private var locked = false
    @State private var pinInput = ""
    @State private var pinError: String?
    @State private var startingContext: AppContextKind = .personal
    @State private var showSignOutConfirm = false

    var body: some View {
        Group {
            switch auth.phase {
            case .checkingSession, .authenticating, .authenticatedBootstrapping:
                GlobalV11Host(initialId: "state-splash", preview: false)
            case .signedOut:
                GlobalSignedOutHostView()
            case .bootstrapFailed:
                BootstrapFailedView(
                    message: auth.error ?? "Bootstrap unavailable",
                    onRetry: { Task { await auth.retryBootstrap() } },
                    onSignOut: { auth.signOut() }
                )
            case .authenticatedNeedsSetup:
                GlobalV11Host(
                    initialId: "authSuccess",
                    preview: false,
                    productionName: auth.identity?.displayName ?? "",
                    onUnlockPin: { pin in
                        localPin = pin
                        appLockEnabled = true
                    },
                    onFinishedSetup: { ctx in
                        startingContext = AppContextKind(rawValue: ctx) ?? .personal
                        auth.completeFirstUseSetup()
                        if appLockEnabled && !localPin.isEmpty {
                            locked = true
                        }
                    },
                    settingsName: auth.identity?.displayName ?? "",
                    settingsEmail: auth.identity?.email ?? auth.emailInput
                )
            case .authenticated:
                if locked {
                    GlobalV11Host(
                        initialId: "state-deviceLock",
                        preview: false,
                        productionPin: pinInput,
                        productionError: pinError,
                        onUnlockPin: { entered in
                            pinInput = entered
                            if entered == localPin {
                                locked = false
                                pinError = nil
                                pinInput = ""
                            } else {
                                pinError = "Incorrect PIN"
                            }
                        }
                    )
                } else if showSignOutConfirm {
                    GlobalV11Host(
                        initialId: "state-logout",
                        preview: false,
                        onClose: { showSignOutConfirm = false },
                        onSignOut: { auth.signOut() }
                    )
                } else if showSettings {
                    GlobalV11Host(
                        initialId: "settings-settings",
                        preview: false,
                        onClose: { showSettings = false },
                        onSignOut: {
                            showSettings = false
                            showSignOutConfirm = true
                        },
                        settingsName: auth.identity?.displayName ?? "",
                        settingsEmail: auth.identity?.email ?? auth.emailInput
                    )
                } else {
                    RootShellView(
                        identity: auth.identity,
                        onSignOut: { showSignOutConfirm = true },
                        onOpenSettings: { showSettings = true },
                        hideBalances: hideBalances,
                        initialContext: startingContext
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
