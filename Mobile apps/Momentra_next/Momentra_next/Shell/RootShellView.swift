import SwiftUI

struct RootShellView: View {
    let identity: BootstrapIdentity?
    let onSignOut: () -> Void
    var onOpenSettings: () -> Void = {}

    @State private var context: AppContextKind = .personal
    @State private var destination: ShellDestination = .pulse
    @State private var headerAction: String?
    @State private var showNxt01References = false

    private var accent: Color {
        switch context {
        case .personal: MomentraTokens.personal
        case .group: MomentraTokens.group
        case .business: MomentraTokens.business
        }
    }

    var body: some View {
        Group {
            if showNxt01References {
                Nxt01ReferenceHost(onClose: { showNxt01References = false })
            } else {
                VStack(spacing: 0) {
                    header
                    ContextSwitcher(selected: $context)
                        .padding(.horizontal, 16)
                        .padding(.bottom, 8)
                        .onChange(of: context) { _, _ in
                            ShellSession.nextGeneration() // cancel stale context loads
                            destination = .pulse
                            headerAction = nil
                        }

                    content
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .padding(.horizontal, 16)

                    ShellBottomNav(selected: $destination, accent: accent)
                        .onChange(of: destination) { _, _ in
                            headerAction = nil
                        }
                }
            }
        }
        .background(MomentraTokens.canvas.ignoresSafeArea())
    }

    private var header: some View {
        // Single row: centered logo + trailing Personal actions (no title row / collapse gap)
        ZStack {
            Image("MomentraLogo")
                .renderingMode(.original)
                .resizable()
                .scaledToFit()
                .frame(height: 28)
                .frame(maxWidth: 160)
                .accessibilityLabel("Momentra")

            if context == .personal {
                HStack(spacing: 0) {
                    Spacer()
                    Button("New") { headerAction = "New" }
                        .foregroundStyle(MomentraTokens.text)
                    Button {
                        headerAction = "Alerts"
                    } label: {
                        Image(systemName: "bell")
                            .frame(width: 48, height: 48)
                    }
                    .accessibilityLabel("Alerts")
                    .foregroundStyle(MomentraTokens.text)
                    Button {
                        onOpenSettings()
                    } label: {
                        Image(systemName: "person")
                            .frame(width: 48, height: 48)
                    }
                    .accessibilityLabel("Profile")
                    .foregroundStyle(MomentraTokens.text)
                }
            }
        }
        .frame(height: 48)
        .padding(.horizontal, 12)
        .padding(.top, 8)
    }

    @ViewBuilder
    private var content: some View {
        if let headerAction {
            UnavailablePanel(
                title: headerAction == "Profile" ? "Global settings" : headerAction,
                message: headerAction == "Profile"
                    ? "Profile opens global settings (full Global States surface is NR03). Signed in as \(identity?.email ?? identity?.userId ?? "unknown")."
                    : headerAction == "New"
                        ? "NXT-01 reference screens validate design-system fidelity (PREVIEW_FIXTURE only)."
                        : "This action is registered incomplete for NR01. No simulated content. No QR, 360, Refer, or Circle on Personal.",
                accent: accent,
                footer: {
                    VStack(spacing: 8) {
                        if headerAction == "New" {
                            Button("Open NXT-01 references") {
                                self.headerAction = nil
                                showNxt01References = true
                            }
                            .foregroundStyle(MomentraTokens.globalPrimary)
                        }
                        Button("Sign out", action: onSignOut)
                            .foregroundStyle(MomentraTokens.muted)
                    }
                }
            )
        } else if context == .business && identity?.businessRuntimeActive != true {
            UnavailablePanel(
                title: "Business unavailable",
                message: "Business runtime is inactive. Capabilities fail closed. No fictitious company or sample records.",
                accent: MomentraTokens.business
            )
        } else if context == .group {
            UnavailablePanel(
                title: "Group deferred",
                message: "Group feature trees are deferred beyond NXT-02 Global. No fictitious active group. Invite QR only when authorized.",
                accent: MomentraTokens.group
            )
        } else if context == .personal && destination == .pulse {
            PersonalPulseScreen()
        } else {
            UnavailablePanel(
                title: "\(destination.rawValue) — not implemented",
                message: "Personal \(destination.rawValue) content ships after Global (NXT-03+). Honest unavailable state — not live data.",
                accent: accent
            )
        }
    }
}

struct ContextSwitcher: View {
    @Binding var selected: AppContextKind

    var body: some View {
        HStack(spacing: 4) {
            ForEach(AppContextKind.allCases) { ctx in
                let fill: Color = {
                    switch ctx {
                    case .personal: MomentraTokens.personal
                    case .group: MomentraTokens.group
                    case .business: MomentraTokens.business
                    }
                }()
                let active = selected == ctx
                Button {
                    selected = ctx
                } label: {
                    Text(ctx.rawValue)
                        .font(.system(size: 13, weight: active ? .semibold : .medium))
                        .foregroundStyle(active ? MomentraTokens.inkOnAccent : MomentraTokens.muted)
                        .frame(maxWidth: .infinity)
                        .frame(height: 40)
                        .background(active ? fill : Color.clear)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                }
                .accessibilityLabel("Context \(ctx.rawValue)")
            }
        }
        .padding(4)
        .background(MomentraTokens.sheet)
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }
}

struct ShellBottomNav: View {
    @Binding var selected: ShellDestination
    let accent: Color

    var body: some View {
        HStack {
            // Catalogue semantics: activity, stack, plus, heart, history
            navItem(.pulse, systemName: "waveform.path.ecg")
            navItem(.moments, systemName: "square.stack.3d.up")
            addButton
            navItem(.life, systemName: "heart")
            navItem(.memory, systemName: "clock.arrow.circlepath")
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 8)
        .background(MomentraTokens.sheet)
    }

    private func navItem(_ dest: ShellDestination, systemName: String) -> some View {
        Button {
            ShellSession.nextGeneration()
            selected = dest
        } label: {
            VStack(spacing: 2) {
                Image(systemName: systemName)
                    .font(.system(size: 18))
                Text(dest.rawValue)
                    .font(.system(size: 11))
            }
            .foregroundStyle(selected == dest ? accent : MomentraTokens.muted)
            .frame(width: 64, height: 48)
        }
        .accessibilityLabel(dest.rawValue)
    }

    private var addButton: some View {
        Button {
            ShellSession.nextGeneration()
            selected = .add
        } label: {
            ZStack {
                Circle()
                    .fill(accent)
                    .frame(width: 44, height: 44)
                Image(systemName: "plus")
                    .foregroundStyle(MomentraTokens.inkOnAccent)
            }
            .frame(width: 48, height: 48)
        }
        .accessibilityLabel("Add")
    }
}

struct UnavailablePanel<Footer: View>: View {
    let title: String
    let message: String
    let accent: Color
    @ViewBuilder var footer: () -> Footer

    init(
        title: String,
        message: String,
        accent: Color,
        @ViewBuilder footer: @escaping () -> Footer = { EmptyView() }
    ) {
        self.title = title
        self.message = message
        self.accent = accent
        self.footer = footer
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Capsule()
                .fill(accent)
                .frame(width: 40, height: 4)
            Text(title)
                .font(.system(size: 20, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
            Text(message)
                .font(.system(size: 14))
                .foregroundStyle(MomentraTokens.muted)
            footer()
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MomentraTokens.card)
        .clipShape(RoundedRectangle(cornerRadius: 20))
    }
}
