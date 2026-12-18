import SwiftUI

/// Shared Momentra design-system primitives for Next host.
/// Visual authority: approved HTML prototypes — not default SwiftUI chrome.

struct MomentraCanvas<Content: View>: View {
    @ViewBuilder var content: () -> Content

    var body: some View {
        ZStack {
            MomentraTokens.canvas.ignoresSafeArea()
            content()
        }
    }
}

struct MomentraContextThemeModifier: ViewModifier {
    let theme: DesignSystemThemeId

    func body(content: Content) -> some View {
        content.environment(\.momentraAccent, theme.accent)
    }
}

private struct MomentraAccentKey: EnvironmentKey {
    static let defaultValue: Color = MomentraTokens.personal
}

extension EnvironmentValues {
    var momentraAccent: Color {
        get { self[MomentraAccentKey.self] }
        set { self[MomentraAccentKey.self] = newValue }
    }
}

extension View {
    func momentraTheme(_ theme: DesignSystemThemeId) -> some View {
        modifier(MomentraContextThemeModifier(theme: theme))
    }
}

struct MomentraSurfaceCard<Content: View>: View {
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            content()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(MomentraTokens.Space.s4)
        .background(MomentraTokens.card)
        .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.panel, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: MomentraTokens.Radius.panel, style: .continuous)
                .stroke(MomentraTokens.border, lineWidth: 1)
        )
    }
}

struct MomentraChip: View {
    let label: String
    var selected: Bool = false
    var accent: Color? = nil
    var action: () -> Void = {}
    @Environment(\.momentraAccent) private var envAccent
    private var resolvedAccent: Color { accent ?? envAccent }

    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(selected ? MomentraTokens.inkOnAccent : MomentraTokens.text)
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(selected ? resolvedAccent : UnifiedObsidian.control)
                .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.chip, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

struct MomentraSegmentedControl: View {
    let options: [String]
    @Binding var selected: String
    var accent: Color? = nil
    @Environment(\.momentraAccent) private var envAccent
    private var resolvedAccent: Color { accent ?? envAccent }

    var body: some View {
        HStack(spacing: 4) {
            ForEach(options, id: \.self) { option in
                let active = selected == option
                Button {
                    selected = option
                } label: {
                    Text(option)
                        .font(.system(size: 13, weight: active ? .semibold : .medium))
                        .foregroundStyle(active ? MomentraTokens.inkOnAccent : UnifiedObsidian.textSecondary)
                        .frame(maxWidth: .infinity)
                        .frame(height: 36)
                        .background(active ? resolvedAccent : Color.clear)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(4)
        .background(UnifiedObsidian.control)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

struct MomentraTextField: View {
    let label: String
    @Binding var text: String
    var isSecure: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label)
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)
            Group {
                if isSecure {
                    SecureField(label, text: $text)
                } else {
                    TextField(label, text: $text)
                }
            }
            .font(.system(size: 16))
            .foregroundStyle(MomentraTokens.text)
            .padding(.horizontal, 14)
            .frame(height: 52)
            .background(UnifiedObsidian.control)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(UnifiedObsidian.border, lineWidth: 1)
            )
        }
    }
}

struct MomentraAppStateView: View {
    enum Kind { case empty, loading, error, success, failClosed }
    let kind: Kind
    let title: String
    let bodyText: String
    var actionTitle: String? = nil
    var action: (() -> Void)? = nil

    private var accent: Color {
        switch kind {
        case .empty: MomentraTokens.globalPrimary
        case .loading: MomentraTokens.personal
        case .error: MomentraTokens.error
        case .success: MomentraTokens.success
        case .failClosed: MomentraTokens.business
        }
    }

    var body: some View {
        MomentraSurfaceCard {
            Text(title)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
            Text(bodyText)
                .font(.system(size: 14))
                .foregroundStyle(MomentraTokens.muted)
            if let actionTitle, let action {
                MomentraPrimaryButton(title: actionTitle, accent: accent, action: action)
                    .padding(.top, 8)
            }
        }
        .accessibilityLabel("\(kind): \(title)")
    }
}

struct MomentraPrimaryButton: View {
    let title: String
    var accent: Color? = nil
    var enabled: Bool = true
    var action: () -> Void
    @Environment(\.momentraAccent) private var envAccent
    private var resolvedAccent: Color { accent ?? envAccent }
    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.jakarta(15, weight: .semibold))
                .foregroundStyle(MomentraTokens.inkOnAccent)
                .frame(maxWidth: .infinity)
                .frame(height: 48)
                .background(enabled ? resolvedAccent : resolvedAccent.opacity(0.35))
                .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityLabel(title)
    }
}

struct MomentraSecondaryButton: View {
    let title: String
    var accent: Color? = nil
    var enabled: Bool = true
    var action: () -> Void
    @Environment(\.momentraAccent) private var envAccent
    private var resolvedAccent: Color { accent ?? envAccent }
    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.jakarta(15, weight: .semibold))
                .foregroundStyle(enabled ? resolvedAccent : UnifiedObsidian.textSecondary.opacity(0.5))
                .frame(maxWidth: .infinity)
                .frame(height: 48)
                .background(UnifiedObsidian.control)
                .overlay(
                    RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous)
                        .stroke(resolvedAccent, lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityLabel(title)
    }
}

struct MomentraProgressBar: View {
    var progress: Double
    var accent: Color = MomentraTokens.personal

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(MomentraTokens.sheet)
                Capsule()
                    .fill(accent)
                    .frame(width: max(0, geo.size.width * min(1, max(0, progress))))
            }
        }
        .frame(height: 8)
    }
}
