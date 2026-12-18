import AuthenticationServices
import Combine
import Foundation
import FirebaseAuth
import GoogleSignIn
import UIKit

enum AuthPhase: Equatable {
    case checkingSession
    case signedOut
    case authenticating
    case authenticatedBootstrapping
    case authenticatedNeedsSetup
    case authenticated
    case bootstrapFailed
}

@MainActor
final class AuthViewModel: ObservableObject {
    @Published var phase: AuthPhase = .checkingSession
    @Published var identity: BootstrapIdentity?
    @Published var error: String?
    @Published var emailInput: String = ""
    @Published var passwordInput: String = ""

    private var handle: AuthStateDidChangeListenerHandle?

    init() {
        handle = Auth.auth().addStateDidChangeListener { [weak self] _, user in
            Task { @MainActor in
                guard let self else { return }
                if user == nil {
                    self.identity = nil
                    if self.phase != .authenticating {
                        self.phase = .signedOut
                    }
                } else if self.identity == nil,
                          self.phase != .authenticatedBootstrapping,
                          self.phase != .authenticating {
                    await self.bootstrap(restore: true)
                }
            }
        }
        if Auth.auth().currentUser == nil {
            phase = .signedOut
        }
    }

    deinit {
        if let handle {
            Auth.auth().removeStateDidChangeListener(handle)
        }
    }

    func signInEmail() async {
        phase = .authenticating
        error = nil
        do {
            _ = try await Auth.auth().signIn(withEmail: emailInput.trimmingCharacters(in: .whitespaces), password: passwordInput)
            await bootstrap(restore: false)
        } catch {
            phase = .signedOut
            self.error = error.localizedDescription
        }
    }

    func signInApple() async {
        phase = .authenticating
        error = nil
        do {
            let nonce = AppleSignInNonce.random()
            let credential = try await AppleSignInController.shared.signIn(
                hashedNonce: AppleSignInNonce.sha256(nonce)
            )
            guard let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else {
                throw AppleSignInError.missingToken
            }
            let firebaseCredential = OAuthProvider.appleCredential(
                withIDToken: idToken,
                rawNonce: nonce,
                fullName: credential.fullName
            )
            _ = try await Auth.auth().signIn(with: firebaseCredential)
            await bootstrap(restore: false)
        } catch let appleError as AppleSignInError where appleError == .cancelled {
            phase = .signedOut
            error = nil
        } catch {
            phase = .signedOut
            self.error = error.localizedDescription
        }
    }

    func signInGoogle(presenting: UIViewController) async {
        phase = .authenticating
        error = nil
        do {
            // Same Firebase iOS client as legacy GoogleService-Info.plist (CLIENT_ID).
            let iosClientID = Bundle.main.object(forInfoDictionaryKey: "CLIENT_ID") as? String
                ?? "315259659778-mdc1l1fo69l2vitvk2c7tp5ak36bn34i.apps.googleusercontent.com"
            let serverClientID = Bundle.main.object(forInfoDictionaryKey: "GOOGLE_WEB_CLIENT_ID") as? String
                ?? "315259659778-vhau66jfi22k27rc8lbgueo3os92knrl.apps.googleusercontent.com"
            let config = GIDConfiguration(clientID: iosClientID, serverClientID: serverClientID)
            GIDSignIn.sharedInstance.configuration = config
            let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
            guard let idToken = result.user.idToken?.tokenString else {
                throw NSError(domain: "MomentraNext", code: 1, userInfo: [NSLocalizedDescriptionKey: "Missing Google ID token"])
            }
            let credential = GoogleAuthProvider.credential(
                withIDToken: idToken,
                accessToken: result.user.accessToken.tokenString
            )
            _ = try await Auth.auth().signIn(with: credential)
            await bootstrap(restore: false)
        } catch {
            phase = .signedOut
            self.error = error.localizedDescription
        }
    }

    func signUp(fullName: String, email: String, password: String) async {
        phase = .authenticating
        error = nil
        do {
            _ = try await Auth.auth().createUser(withEmail: email.trimmingCharacters(in: .whitespaces), password: password)
            try await Auth.auth().currentUser?.sendEmailVerification()
            _ = fullName
            phase = .signedOut
            emailInput = email
            passwordInput = ""
        } catch {
            phase = .signedOut
            self.error = error.localizedDescription
        }
    }

    func sendPasswordReset(email: String) async {
        // Always present generic confirmation in UI; do not surface enumeration.
        try? await Auth.auth().sendPasswordReset(withEmail: email.trimmingCharacters(in: .whitespaces))
        error = nil
    }

    func completeFirstUseSetup() {
        UserDefaults.standard.set(true, forKey: "nxt02_first_use_completed")
        phase = .authenticated
    }

    func signOut() {
        try? Auth.auth().signOut()
        GIDSignIn.sharedInstance.signOut()
        identity = nil
        phase = .signedOut
        error = nil
    }

    func retryBootstrap() async {
        guard Auth.auth().currentUser != nil else { return }
        await bootstrap(restore: true)
    }

    private func bootstrap(restore: Bool) async {
        phase = .authenticatedBootstrapping
        error = nil
        do {
            let identity = try await APIClient.getMe()
            self.identity = identity
            let firstUseDone = UserDefaults.standard.bool(forKey: "nxt02_first_use_completed")
            self.phase = (!firstUseDone && !restore) ? .authenticatedNeedsSetup : .authenticated
            self.passwordInput = ""
        } catch {
            // Honest failure — keep Firebase session; do not invent identity.
            self.identity = nil
            self.phase = .bootstrapFailed
            self.error = error.localizedDescription
        }
    }
}
