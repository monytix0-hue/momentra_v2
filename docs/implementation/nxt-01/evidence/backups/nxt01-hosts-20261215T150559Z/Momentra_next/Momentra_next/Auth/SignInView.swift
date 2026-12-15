import SwiftUI
import UIKit

struct SignInView: View {
    @EnvironmentObject private var auth: AuthViewModel

    var body: some View {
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
            Text("Sign in with your Momentra account")
                .font(.system(size: 14))
                .foregroundStyle(MomentraTokens.muted)
                .multilineTextAlignment(.center)
                .padding(.top, 4)
                .padding(.bottom, 12)

            TextField("Email", text: $auth.emailInput)
                .textInputAutocapitalization(.never)
                .keyboardType(.emailAddress)
                .padding(14)
                .background(MomentraTokens.sheet)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(MomentraTokens.text)

            SecureField("Password", text: $auth.passwordInput)
                .padding(14)
                .background(MomentraTokens.sheet)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(MomentraTokens.text)

            if let error = auth.error, !error.isEmpty {
                Text(error)
                    .font(.system(size: 13))
                    .foregroundStyle(MomentraTokens.globalPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }

            Button {
                Task { await auth.signInEmail() }
            } label: {
                Text("Sign in")
                    .fontWeight(.semibold)
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
            }
            .background(MomentraTokens.globalPrimary)
            .foregroundStyle(MomentraTokens.inkOnAccent)
            .clipShape(RoundedRectangle(cornerRadius: 16))

            Button {
                Task {
                    if let presenter = topViewController() {
                        await auth.signInGoogle(presenting: presenter)
                    }
                }
            } label: {
                Text("Continue with Google")
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
            }
            .overlay(
                RoundedRectangle(cornerRadius: 16)
                    .stroke(MomentraTokens.card, lineWidth: 1)
            )
            .foregroundStyle(MomentraTokens.text)

            Spacer()
        }
        .padding(.horizontal, 24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(MomentraTokens.canvas.ignoresSafeArea())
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
