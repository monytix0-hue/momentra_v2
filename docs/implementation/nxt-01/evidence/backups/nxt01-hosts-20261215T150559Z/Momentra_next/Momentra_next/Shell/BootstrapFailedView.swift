import SwiftUI

struct BootstrapFailedView: View {
    let message: String
    let onRetry: () -> Void
    let onSignOut: () -> Void

    var body: some View {
        VStack(spacing: 16) {
            Text("Bootstrap unavailable")
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
            Text(message)
                .font(.system(size: 14))
                .foregroundStyle(MomentraTokens.muted)
                .multilineTextAlignment(.center)
            Button(action: onRetry) {
                Text("Retry bootstrap")
                    .fontWeight(.semibold)
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
            }
            .background(MomentraTokens.globalPrimary)
            .foregroundStyle(MomentraTokens.inkOnAccent)
            .clipShape(RoundedRectangle(cornerRadius: 16))
            Button(action: onSignOut) {
                Text("Sign out")
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
            }
            .foregroundStyle(MomentraTokens.text)
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(MomentraTokens.canvas.ignoresSafeArea())
    }
}
