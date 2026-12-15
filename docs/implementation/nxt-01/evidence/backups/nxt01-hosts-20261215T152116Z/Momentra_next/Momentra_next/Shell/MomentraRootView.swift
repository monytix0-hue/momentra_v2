import SwiftUI

struct MomentraRootView: View {
    @EnvironmentObject private var auth: AuthViewModel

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
                SignInView()
            case .bootstrapFailed:
                BootstrapFailedView(
                    message: auth.error ?? "Bootstrap unavailable",
                    onRetry: { Task { await auth.retryBootstrap() } },
                    onSignOut: { auth.signOut() }
                )
            case .authenticated:
                RootShellView(identity: auth.identity, onSignOut: { auth.signOut() })
            }
        }
    }
}
