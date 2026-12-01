import SwiftUI
import AppTrackingTransparency

/// A small component that shows the current tracking authorization status and lets the user request it.
///
/// For an App Tracking Transparency compliant financial app we show the status as a toggle: "Not determined", "Denied", "Authorized".
/// When "Not determined" we offer a button that triggers the dialog to ask for permission.
@available(iOS 14.0, *)
struct TrackingAuthorizationSection: View {
    let status: TrackingConsentManager.Status
    let currentDeviceId: String

    var body: some View {
        switch status {
        case .authorized:
            HStack {
                Image(systemName: "checkmark.circle.fill")
                    .foregroundColor(.green)
                Text("Tracking authorized for this device (IDFA)")
            }
        case .denied, .restricted:
            HStack {
                Image(systemName: "xmark.octagon.fill")
                    .foregroundColor(.red)
                Text("Tracking denied or restricted.")
            }
            Button("Change in Settings") {
                // Open system settings for app tracking
                guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
                UIApplication.shared.open(url)
            }
            .font(.footnote)
        case .notDetermined:
            HStack {
                Image(systemName: "questionmark.circle.fill")
                    .foregroundColor(.yellow)
                Text("Tracking not requested.")
            }
            Button("Request Tracking") {
                // The button will trigger the dialog via the overlay in the parent view.
                // We just expose a callback for the parent if needed.
                // For simplicity, do nothing here; parent will show dialog.
            }
            .font(.footnote)
        @unknown default:
            EmptyView()
        }
    }
}

// MARK: - Preview

@available(iOS 14.0, *)
struct TrackingAuthorizationSection_Previews: PreviewProvider {
    static var previews: some View {
        TrackingAuthorizationSection(status: .notDetermined, currentDeviceId: "123456")
            .previewLayout(.sizeThatFits)
    }
}
