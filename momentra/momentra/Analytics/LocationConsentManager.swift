import Foundation
import UIKit
import CoreLocation
import Combine

/// Location consent and capture manager for iOS.
///
/// Momentra is a financial app, so location is requested only for explicit value to the user —
/// nearby branch finder, location-based financial insights — and never tracked in the background
/// or shared with third parties. Access is "when in use" only (`requestWhenInUseAuthorization`).
///
/// The manager mirrors the Android `LocationPermissionHandler` so both shells stay in parity:
/// request → status → optional capture. The actual geo coordinates, when captured, are passed to
/// the caller via the published `lastLocation`; this class does not persist coordinates itself.
final class LocationConsentManager: NSObject, ObservableObject {
    static let shared = LocationConsentManager()

    @Published private(set) var authorizationStatus: CLAuthorizationStatus
    @Published private(set) var lastLocation: CLLocation?

    private let locationManager: CLLocationManager

    private override init() {
        // A fresh CLLocationManager is created on the main thread so its delegate callbacks arrive
        // there. Creating it on a background queue silently drops the delegate.
        self.locationManager = CLLocationManager()
        self.authorizationStatus = locationManager.authorizationStatus
        super.init()
        locationManager.delegate = self
        // Financial app: coarse accuracy is enough for branch-finder / regional insights, and it
        // is kinder to battery and privacy than `kCLLocationAccuracyBest`.
        locationManager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    /// Request "when in use" authorization. If the user already decided, this is a no-op and the
    /// caller should rely on `authorizationStatus`.
    func requestLocationPermission() {
        switch authorizationStatus {
        case .notDetermined:
            locationManager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways:
            // Already granted — fetch a single fix so the caller has coordinates.
            requestOneShotLocation()
        case .denied, .restricted:
            // No system prompt will be shown; the caller should route to Settings.
            break
        @unknown default:
            break
        }
    }

    /// Ask for a single location fix. Only call this when authorized, otherwise iOS does nothing.
    func requestOneShotLocation() {
        guard authorizationStatus == .authorizedWhenInUse || authorizationStatus == .authorizedAlways else {
            return
        }
        locationManager.requestLocation()
    }

    /// Open the app's row in Settings so a user who denied location can re-enable it.
    func openSettings() {
        guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }
}

extension LocationConsentManager: CLLocationManagerDelegate {
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        authorizationStatus = manager.authorizationStatus
        if authorizationStatus == .authorizedWhenInUse || authorizationStatus == .authorizedAlways {
            requestOneShotLocation()
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        lastLocation = locations.last
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // Surface nothing to the user here — a failed fix is a transient, not a settings change.
        // The caller can re-request via `requestOneShotLocation()`.
        #if DEBUG
        print("[LocationConsentManager] location fix failed: \(error.localizedDescription)")
        #endif
    }
}
