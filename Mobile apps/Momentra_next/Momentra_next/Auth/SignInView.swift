import SwiftUI
import UIKit

struct SignInView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var showNxt01References = false
    @State private var showNxt03Personal = false
    @State private var showGlobalGallery = false
    var onForgotPassword: (() -> Void)? = nil
    var onCreateAccount: (() -> Void)? = nil

    var body: some View {
        Group {
            if showGlobalGallery {
                GlobalV11GalleryView(onClose: { showGlobalGallery = false })
            } else if showNxt03Personal {
                Nxt03PersonalReferenceHost(onClose: { showNxt03Personal = false })
            } else if showNxt01References {
                Nxt01ReferenceHost(onClose: { showNxt01References = false })
            } else {
                signInForm
            }
        }
    }

    private var signInForm: some View {
        MomentraCanvas {
            VStack(spacing: 16) {
                Spacer()
                Image("MomentraLogo")
                    .renderingMode(.original)
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: 280)
                    .frame(height: 72)
                    .accessibilityLabel("Momentra")
                    .accessibilityAddTraits(.isHeader)
                Text("Good to see you.")
                    .font(.system(size: 26, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
                Text("Sign in to continue your moments.")
                    .font(.system(size: 14))
                    .foregroundStyle(MomentraTokens.muted)
                    .multilineTextAlignment(.center)
                    .padding(.bottom, 8)

                MomentraTextField(label: "Email", text: $auth.emailInput)
                MomentraTextField(label: "Password", text: $auth.passwordInput, isSecure: true)

                if let onForgotPassword {
                    HStack {
                        Spacer()
                        Button("Forgot password?", action: onForgotPassword)
                            .font(.system(size: 13))
                            .foregroundStyle(MomentraTokens.muted)
                    }
                }

                if let error = auth.error, !error.isEmpty {
                    Text(error)
                        .font(.system(size: 13))
                        .foregroundStyle(MomentraTokens.globalPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                MomentraPrimaryButton(title: "Sign in", accent: MomentraTokens.globalPrimary) {
                    Task { await auth.signInEmail() }
                }

                MomentraSecondaryButton(title: "Continue with Google") {
                    Task {
                        if let presenter = topViewController() {
                            await auth.signInGoogle(presenting: presenter)
                        }
                    }
                }

                if let onCreateAccount {
                    MomentraTertiaryButton(title: "New here? Create account", action: onCreateAccount)
                }

                #if DEBUG
                Button("NXT-02 Global gallery (DEBUG · PREVIEW_FIXTURE)") {
                    showGlobalGallery = true
                }
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)
                .padding(.top, 8)
                Button("NXT-03 Personal gallery (DEBUG · PREVIEW_FIXTURE)") {
                    showNxt03Personal = true
                }
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)
                .padding(.top, 8)
                Button("NXT references (DEBUG · PREVIEW_FIXTURE)") {
                    showNxt01References = true
                }
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)
                .padding(.top, 8)
                #endif

                Spacer()
            }
            .padding(.horizontal, 24)
        }
        .momentraTheme(.global)
    }

    private func topViewController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap(\.windows).first { $0.isKeyWindow }
        var top = window?.rootViewController
        while let presented = top?.presentedViewController {
            top = presented
        }
        return top
    }
}
