import SwiftUI

struct GlobalWelcomeView: View {
    var onDiscover: () -> Void
    var onCreateAccount: () -> Void
    var onSignIn: () -> Void

    var body: some View {
        MomentraCanvas {
            ScrollView {
                VStack(spacing: 16) {
                    Image("MomentraLogo")
                        .resizable()
                        .scaledToFit()
                        .frame(maxWidth: 280)
                        .frame(height: 88)
                        .accessibilityLabel("Momentra")
                    Text("Life happens in moments.")
                        .font(.system(size: 28, weight: .bold))
                        .foregroundStyle(MomentraTokens.text)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text("Plan, track money and create memories — all in the context of what matters to you.")
                        .font(.system(size: 14))
                        .foregroundStyle(MomentraTokens.muted)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    HStack(spacing: 8) {
                        metric("Personal", "Life & money", MomentraTokens.personal)
                        metric("Group", "Better together", MomentraTokens.group)
                        metric("Business", "Work & growth", MomentraTokens.business)
                    }
                    MomentraPrimaryButton(title: "Discover how Momentra works", accent: MomentraTokens.globalPrimary, action: onDiscover)
                    MomentraSecondaryButton(title: "Create your account", action: onCreateAccount)
                    MomentraTertiaryButton(title: "Sign in", action: onSignIn)
                    Text("Product education is accessible before signup; no private data is displayed.")
                        .font(.system(size: 11))
                        .foregroundStyle(MomentraTokens.muted)
                }
                .padding(24)
            }
        }
        .momentraTheme(.global)
    }

    private func metric(_ title: String, _ subtitle: String, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.system(size: 13, weight: .semibold)).foregroundStyle(color)
            Text(subtitle).font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MomentraTokens.card)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

struct GlobalAuthMessageView: View {
    let title: String
    let bodyText: String
    var primary: (String, () -> Void)
    var secondary: (String, () -> Void)? = nil

    var body: some View {
        MomentraCanvas {
            VStack(spacing: 16) {
                Spacer()
                Text(title).font(.system(size: 26, weight: .bold)).foregroundStyle(MomentraTokens.text)
                Text(bodyText).font(.system(size: 14)).foregroundStyle(MomentraTokens.muted)
                MomentraPrimaryButton(title: primary.0, accent: MomentraTokens.globalPrimary, action: primary.1)
                if let secondary {
                    MomentraSecondaryButton(title: secondary.0, action: secondary.1)
                }
                Spacer()
            }
            .padding(24)
        }
        .momentraTheme(.global)
    }
}

struct GlobalSignUpView: View {
    @Binding var fullName: String
    @Binding var email: String
    @Binding var password: String
    @Binding var confirmPassword: String
    @Binding var consent: Bool
    var error: String?
    var onSubmit: () -> Void
    var onSignIn: () -> Void

    var body: some View {
        MomentraCanvas {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text("CREATE ACCOUNT").font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                    Text("Make room for more.").font(.system(size: 26, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    Text("Create one account for every context.").font(.system(size: 14)).foregroundStyle(MomentraTokens.muted)
                    MomentraTextField(label: "Full name", text: $fullName)
                    MomentraTextField(label: "Email", text: $email)
                    MomentraTextField(label: "Password", text: $password, isSecure: true)
                    MomentraTextField(label: "Confirm password", text: $confirmPassword, isSecure: true)
                    Toggle(isOn: $consent) {
                        Text("I agree to the terms and privacy notice.").font(.system(size: 13)).foregroundStyle(MomentraTokens.muted)
                    }
                    .tint(MomentraTokens.globalPrimary)
                    if let error, !error.isEmpty {
                        Text(error).font(.system(size: 13)).foregroundStyle(MomentraTokens.globalPrimary)
                    }
                    MomentraPrimaryButton(title: "Create account", accent: MomentraTokens.globalPrimary, action: onSubmit)
                    MomentraTertiaryButton(title: "Already have an account? Sign in", action: onSignIn)
                }
                .padding(24)
            }
        }
        .momentraTheme(.global)
    }
}

struct GlobalForgotPasswordView: View {
    @Binding var email: String
    var onSubmit: () -> Void
    var onBack: () -> Void

    var body: some View {
        MomentraCanvas {
            VStack(alignment: .leading, spacing: 14) {
                Text("Forgot your password?").font(.system(size: 26, weight: .bold)).foregroundStyle(MomentraTokens.text)
                Text("Enter the email associated with your account.").font(.system(size: 14)).foregroundStyle(MomentraTokens.muted)
                MomentraTextField(label: "Email address", text: $email)
                MomentraPrimaryButton(title: "Send reset link", accent: MomentraTokens.globalPrimary, action: onSubmit)
                MomentraTertiaryButton(title: "Back to sign in", action: onBack)
                Text("Confirmation is generic to avoid account enumeration.")
                    .font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                Spacer()
            }
            .padding(24)
        }
        .momentraTheme(.global)
    }
}

struct GlobalDeviceLockView: View {
    @Binding var pin: String
    var error: String?
    var onUnlock: () -> Void

    var body: some View {
        MomentraCanvas {
            VStack(alignment: .leading, spacing: 14) {
                Text("APP LOCK").font(.system(size: 11)).foregroundStyle(MomentraTokens.muted)
                Text("Welcome back").font(.system(size: 26, weight: .bold)).foregroundStyle(MomentraTokens.text)
                Text("Enter your PIN to continue.").font(.system(size: 14)).foregroundStyle(MomentraTokens.muted)
                MomentraTextField(label: "PIN", text: $pin, isSecure: true)
                if let error, !error.isEmpty {
                    Text(error).font(.system(size: 13)).foregroundStyle(MomentraTokens.globalPrimary)
                }
                MomentraPrimaryButton(title: "Unlock", accent: MomentraTokens.globalPrimary, action: onUnlock)
                Spacer()
            }
            .padding(24)
        }
        .momentraTheme(.global)
    }
}
