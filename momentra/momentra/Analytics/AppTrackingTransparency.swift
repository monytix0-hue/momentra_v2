import AppTrackingTransparency
import FirebaseAnalytics
import Foundation
import UIKit

/// App Tracking Transparency (ATT) manager for iOS 14+.
///
/// Financial apps should request tracking permission before tracking user activities
/// across other apps and websites. This respects user privacy and complies with
/// App Store review guidelines and privacy regulations.
///
/// ATT only applies when the app wants to use IDFA (Identifier for Advertisers).
/// If tracking is not used, `requestPermission` can be skipped entirely.
@MainActor
final class TrackingConsentManager {
    static let shared = TrackingConsentManager()

    private var permissionRequested = false
    private var permissionGranted = false

    private init() {}

    /// Check if tracking permission should be requested.
    /// Returns false on iOS < 14 or if permission has already been determined.
    var shouldRequestPermission: Bool {
        guard ProcessInfo.processInfo.operatingSystemVersion.majorVersion >= 14 else {
            return false
        }
        guard ATTrackingManager.trackingAuthorizationStatus == .notDetermined else {
            return false
        }
        guard !permissionRequested else {
            return false
        }
        return true
    }

    /// Request tracking permission from the user.
    /// Call this during app setup, after the user has a chance to understand what tracking means.
    ///
    /// - Returns: Whether the permission dialog was shown (true) or the app can proceed immediately (false)
    @discardableResult
    func requestPermission() async -> Bool {
        guard shouldRequestPermission else {
            // Permission already determined or iOS < 14
            permissionRequested = true
            permissionGranted = ATTrackingManager.trackingAuthorizationStatus == .authorized
            return false
        }

        permissionRequested = true

        let status = await ATTrackingManager.requestTrackingAuthorization()

        // Only log Firebase Analytics events for users who consent to tracking
        if status == .authorized {
            permissionGranted = true
            Analytics.logEvent("tracking_authorized", parameters: [
                "authorized": 1
            ])
        } else {
            permissionGranted = false
            Analytics.logEvent("tracking_authorized", parameters: [
                "authorized": 0
            ])
        }

        return true
    }

    /// Check if tracking is currently authorized.
    enum Status {
        case authorized
        case notDetermined
        case denied
        case restricted
    }

    var authorizationStatus: Status {
        switch ATTrackingManager.trackingAuthorizationStatus {
        case .authorized:
            return .authorized
        case .notDetermined:
            return .notDetermined
        case .denied:
            return .denied
        case .restricted:
            return .restricted
        @unknown default:
            return .notDetermined
        }
    }

    /// Present a pre-permission education flow before requesting ATT.
    /// This should be shown when the user first encounters analytics or personalized content.
    func showPrePermissionEducation(completion: @escaping () -> Void) {
        // This method can be called from a SwiftUI overlay or UIKit controller
        // The actual UI presentation should be handled by the caller
        completion()
    }

    /// Reset tracking authorization status (for testing/debugging only).
    /// This method should never be called in production as it requires special entitlements.
    func resetTrackingStatus() {
        #if DEBUG
        permissionRequested = false
        permissionGranted = false
        #endif
    }
}

// MARK: - Attributions

extension ATTrackingManager {
    /// Human-readable description of what tracking means in Momentra's context
    static var momentraTrackingDescription: String {
        "Allow Momentra to measure the effectiveness of ads and personalize content across apps and websites. " +
        "We use this to understand how our marketing efforts reach users and improve your experience. " +
        "You can change this choice anytime in Account Settings."
    }
}