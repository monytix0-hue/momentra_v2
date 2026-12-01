import SwiftUI
import AppTrackingTransparency
import FirebaseAnalytics

/// A reusable modal dialog to request App Tracking Transparency permission.
/// It uses the `AppTrackingTransparency` manager for status, and returns after user decides.
///
/// Usage:
/// ```swift
/// AppTrackingTransparencyDialog(
///     isPresented: $showDialog,
///     onRequest: {
///         await TrackingConsentManager.shared.requestPermission()
///         // refresh UI or send analytics
///     }
/// )
/// ```
@available(iOS 14.0, *)
struct AppTrackingTransparencyDialog: View {
    @Binding var isPresented: Bool
    let onRequest: () async -> Void
    @State private var isProcessing = false

    var body: some View {
        VStack(spacing: 16) {
            Text("Tracking Permission")
                .font(.headline)
            Text(ATTrackingManager.momentraTrackingDescription)
                .font(.body)
                .multilineTextAlignment(.center)
                .padding(.horizontal)
                .foregroundColor(.secondary)

            if isProcessing {
                ProgressView()
            }

            HStack {
                Button("No, Thanks") {
                    isPresented = false
                }
                .frame(maxWidth: .infinity)

                Button("Continue") {
                    Task {
                        isProcessing = true
                        await onRequest()
                        isProcessing = false
                        isPresented = false
                    }
                }
                .frame(maxWidth: .infinity)
                .buttonStyle(.borderedProminent)
                .disabled(isProcessing)
            }
            .padding(.horizontal)
        }
        .padding(
            EdgeInsets(top: 24, leading: 16, bottom: 24, trailing: 16)
        )
        .background(RoundedRectangle(cornerRadius: 12).fill(Color(.systemBackground)))
        .shadow(radius: 8)
        .frame(maxWidth: 360)
        .padding(.horizontal, 20)
    }
}

// MARK: - Preview

@available(iOS 14.0, *)
struct TrackingAuthorizationDialog_Previews: PreviewProvider {
    static var previews: some View {
        AppTrackingTransparencyDialog(isPresented: .constant(true), onRequest: {})
    }
}
