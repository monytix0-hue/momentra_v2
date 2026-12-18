import SwiftUI

struct GlobalV11PrimaryButton: View {
    let label: String
    var kind: GlobalV11Btn = .primary
    var enabled: Bool = true
    var icon: String? = nil
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if let resolved = (icon == "" ? nil : (icon ?? v11ButtonIcon(label))) {
                    GlobalV11Glyph(kind: resolved, color: fg, size: 16)
                }
                Text(label)
            }
                .font(.jakarta(13, weight: .bold))
                .foregroundStyle(fg)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 13)
                .background(bg)
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(kind == .secondary ? GlobalV11Tokens.secondaryBorder : Color.clear, lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityLabel(label)
    }

    private var bg: Color {
        switch kind {
        case .primary: enabled ? GlobalV11Tokens.gold : GlobalV11Tokens.gold.opacity(0.4)
        case .secondary: GlobalV11Tokens.secondaryBtn
        case .ghost: Color.clear
        case .danger: GlobalV11Tokens.danger
        }
    }

    private var fg: Color {
        switch kind {
        case .primary: GlobalV11Tokens.ink
        case .ghost: GlobalV11Tokens.light
        case .danger: GlobalV11Tokens.dangerInk
        case .secondary: Color(hex: 0xE5EDF8)
        }
    }
}

private struct SignedInSettingsObsidianKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    var signedInSettingsObsidian: Bool {
        get { self[SignedInSettingsObsidianKey.self] }
        set { self[SignedInSettingsObsidianKey.self] = newValue }
    }
}

struct GlobalV11Field: View {
    @Environment(\.signedInSettingsObsidian) private var settingsObsidian
    let label: String
    @Binding var value: String
    var placeholder: String = ""
    var password: Bool = false
    var error: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12, weight: .semibold)).foregroundStyle(settingsObsidian ? UnifiedObsidian.textPrimary : Color(hex: 0xDFEAF7))
            Group {
                if password {
                    SecureField(placeholder, text: $value)
                } else {
                    TextField(placeholder, text: $value)
                }
            }
            .font(.jakarta(14))
            .foregroundStyle(Color(hex: 0xEDF6FF))
            .padding(.horizontal, 12)
            .frame(height: 46)
            .background(settingsObsidian ? UnifiedObsidian.control : GlobalV11Tokens.fieldBg)
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .stroke(error == nil ? (settingsObsidian ? UnifiedObsidian.border : GlobalV11Tokens.fieldBorder) : Color(hex: 0xE48898), lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .accessibilityLabel(label)
            if let error, !error.isEmpty {
                Text(error).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.error)
            }
        }
    }
}

struct GlobalV11SelectRow: View {
    let label: String
    let value: String
    let options: [String]
    var onSelect: (String) -> Void
    @Environment(\.signedInSettingsObsidian) private var settingsObsidian

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12, weight: .semibold)).foregroundStyle(settingsObsidian ? UnifiedObsidian.textPrimary : Color(hex: 0xDFEAF7))
            ForEach(Array(options.chunked(2).enumerated()), id: \.offset) { _, row in
                HStack(spacing: 8) {
                    ForEach(row, id: \.self) { opt in
                        Button {
                            onSelect(opt)
                        } label: {
                            Text(opt)
                                .font(.jakarta(12))
                                .foregroundStyle(opt == value ? GlobalV11Tokens.ink : GlobalV11Tokens.text)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 12)
                                .background(opt == value ? GlobalV11Tokens.gold : (settingsObsidian ? UnifiedObsidian.control : GlobalV11Tokens.card))
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(label) \(opt)")
                    }
                    if row.count == 1 { Spacer() }
                }
            }
        }
        .padding(.bottom, 8)
    }
}

struct GlobalV11Heading: View {
    let title: String
    let sub: String
    var onSettings: (() -> Void)? = nil

    var body: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 4) {
                Text(sub.uppercased())
                    .font(.jakarta(10, weight: .bold))
                    .tracking(1.25)
                    .foregroundStyle(GlobalV11Tokens.gold)
                Text(title)
                    .font(.jakarta(28, weight: .bold))
                    .foregroundStyle(GlobalV11Tokens.text)
            }
            Spacer()
            if let onSettings {
                Button(action: onSettings) {
                    Text("⚙")
                        .foregroundStyle(Color(hex: 0xE0EAFA))
                        .frame(width: 37, height: 37)
                }
                .accessibilityLabel("Settings")
            }
        }
        .padding(.bottom, 14)
    }
}

struct GlobalV11Hero: View {
    let art: String
    let kicker: String
    let title: String
    let copy: String
    var dark: Bool = false

    var body: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 6) {
                Text(kicker.uppercased())
                    .font(.jakarta(10, weight: .bold))
                    .foregroundStyle(dark ? GlobalV11Tokens.light : Color(hex: 0x674020))
                Text(title)
                    .font(.jakarta(26, weight: .bold))
                    .foregroundStyle(dark ? GlobalV11Tokens.text : Color(hex: 0x3B220F))
                Text(copy)
                    .font(.jakarta(13))
                    .foregroundStyle((dark ? GlobalV11Tokens.muted : Color(hex: 0x3B220F)).opacity(dark ? 1 : 0.86))
            }
            Spacer(minLength: 8)
            GlobalV11Art(kind: art, size: 122)
        }
        .padding(18)
        .background(dark ? GlobalV11Tokens.heroDarkBrush : GlobalV11Tokens.heroBrush)
        .overlay(RoundedRectangle(cornerRadius: 21, style: .continuous).stroke(Color(hex: 0xE9AB64), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 21, style: .continuous))
    }
}

struct GlobalV11AuthTitle: View {
    let art: String
    let title: String
    let copy: String

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ZStack {
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(GlobalV11Tokens.authIllustrationBrush)
                    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Color(hex: 0x684832), lineWidth: 1))
                    .frame(height: 133)
                GlobalV11Art(kind: art, size: 145)
            }
            Text(title)
                .font(.jakarta(29, weight: .bold))
                .foregroundStyle(GlobalV11Tokens.text)
                .padding(.top, 12)
            Text(copy)
                .font(.jakarta(13))
                .foregroundStyle(GlobalV11Tokens.muted)
                .padding(.top, 6)
                .padding(.bottom, 12)
        }
    }
}

struct GlobalV11Centered<Actions: View>: View {
    let art: String
    let title: String
    let copy: String
    @ViewBuilder var actions: () -> Actions

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .fill(GlobalV11Tokens.artStageBrush)
                    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Color(hex: 0x694D35), lineWidth: 1))
                    .frame(height: 164)
                GlobalV11Art(kind: art, size: 164)
            }
            Text(title)
                .font(.jakarta(26, weight: .bold))
                .foregroundStyle(GlobalV11Tokens.text)
                .multilineTextAlignment(.center)
                .padding(.top, 12)
            Text(copy)
                .font(.jakarta(13))
                .foregroundStyle(GlobalV11Tokens.muted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 320)
                .padding(.top, 6)
            VStack(spacing: 8, content: actions)
                .padding(.top, 15)
        }
        .frame(maxWidth: .infinity)
    }
}

struct GlobalV11Notice: View {
    let type: String
    let title: String
    let copy: String
    var dismissible: Bool = false
    var onDismiss: (() -> Void)? = nil

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Text("i").fontWeight(.bold).foregroundStyle(fg)
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.jakarta(13, weight: .bold)).foregroundStyle(fg)
                Text(copy).font(.jakarta(12)).foregroundStyle(fg.opacity(0.88))
            }
            Spacer()
            if dismissible {
                Button("×") { onDismiss?() }
                    .foregroundStyle(fg)
                    .accessibilityLabel("Dismiss")
            }
        }
        .padding(12)
        .background(bg)
        .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(border, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
    }

    private var palette: (Color, Color, Color) {
        switch type {
        case "warn": (Color(hex: 0x3D3030), Color(hex: 0x9F6D43), Color(hex: 0xFFDDAD))
        case "error": (Color(hex: 0x3E2535), Color(hex: 0x925360), Color(hex: 0xFFC5CE))
        case "purple": (Color(hex: 0x392A22), Color(hex: 0xA96A36), Color(hex: 0xFFDFB2))
        default: (Color(hex: 0x1A3445), Color(hex: 0x3D617F), Color(hex: 0xD1EAFF))
        }
    }
    private var bg: Color { palette.0 }
    private var border: Color { palette.1 }
    private var fg: Color { palette.2 }
}

struct GlobalV11ListRow: View {
    let title: String
    var desc: String? = nil
    var tone: String = "brand"
    var icon: String? = nil
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 12, style: .continuous).fill(shell)
                    GlobalV11Glyph(kind: icon ?? v11IconForTitle(title), color: tone == "mint" ? GlobalV11Tokens.mintSoft : GlobalV11Tokens.iconShellInk, size: 20)
                }
                .frame(width: 39, height: 39)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.jakarta(13, weight: .semibold)).foregroundStyle(GlobalV11Tokens.text)
                    if let desc, !desc.isEmpty {
                        Text(desc).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                    }
                }
                Spacer()
                Text("›").foregroundStyle(Color(hex: 0x8FAAC3))
            }
            .padding(12)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }

    private var shell: Color {
        switch tone {
        case "red": Color(hex: 0x522B3A)
        case "cyan": Color(hex: 0x1B4054)
        case "mint": Color(hex: 0x1B3A34)
        default: GlobalV11Tokens.iconShell
        }
    }
}

struct GlobalV11RowList<Content: View>: View {
    @ViewBuilder var content: () -> Content
    @Environment(\.signedInSettingsObsidian) private var settingsObsidian
    var body: some View {
        VStack(spacing: 0, content: content)
            .background(settingsObsidian ? UnifiedObsidian.raised : GlobalV11Tokens.rowList)
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(settingsObsidian ? UnifiedObsidian.border : GlobalV11Tokens.rowBorder, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

struct GlobalV11ToggleRow: View {
    let title: String
    let desc: String
    let checked: Bool
    var icon: String? = nil
    var onToggle: () -> Void
    @Environment(\.signedInSettingsObsidian) private var settingsObsidian

    var body: some View {
        Button(action: onToggle) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 12, style: .continuous).fill(GlobalV11Tokens.iconShell)
                    GlobalV11Glyph(kind: icon ?? v11IconForTitle(title, toggle: true), color: GlobalV11Tokens.iconShellInk, size: 20)
                }
                .frame(width: 39, height: 39)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.jakarta(13, weight: .semibold)).foregroundStyle(GlobalV11Tokens.text)
                    Text(desc).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                }
                Spacer()
                ZStack(alignment: checked ? .trailing : .leading) {
                    Capsule().fill(checked ? GlobalV11Tokens.gold : (settingsObsidian ? UnifiedObsidian.control : Color(hex: 0x405166))).frame(width: 43, height: 25)
                    Circle().fill(checked ? Color(hex: 0x412811) : Color(hex: 0xD1DBE4)).frame(width: 19, height: 19).padding(3)
                }
            }
            .padding(12)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}

struct GlobalV11Stepper: View {
    let count: Int
    let done: Int
    var body: some View {
        HStack(spacing: 5) {
            ForEach(0..<count, id: \.self) { i in
                Capsule()
                    .fill(i < done ? GlobalV11Tokens.gold : Color(hex: 0x33475D))
                    .frame(height: 4)
            }
        }
        .padding(.vertical, 8)
    }
}

struct GlobalV11Skeleton: View {
    @State private var shift: CGFloat = 0
    var body: some View {
        let gradient = LinearGradient(
            colors: [Color(hex: 0x1A2B3F), Color(hex: 0x263E54), Color(hex: 0x1A2B3F)],
            startPoint: UnitPoint(x: shift, y: 0.5),
            endPoint: UnitPoint(x: shift + 1, y: 0.5)
        )
        VStack(alignment: .leading, spacing: 12) {
            RoundedRectangle(cornerRadius: 10).fill(gradient).frame(width: 180, height: 12)
            RoundedRectangle(cornerRadius: 20).fill(gradient).frame(height: 140)
            HStack(spacing: 9) {
                RoundedRectangle(cornerRadius: 16).fill(gradient).frame(height: 94)
                RoundedRectangle(cornerRadius: 16).fill(gradient).frame(height: 94)
            }
            HStack(spacing: 9) {
                RoundedRectangle(cornerRadius: 16).fill(gradient).frame(height: 94)
                RoundedRectangle(cornerRadius: 16).fill(gradient).frame(height: 94)
            }
        }
        .onAppear {
            withAnimation(.linear(duration: 1.5).repeatForever(autoreverses: false)) { shift = 1 }
        }
    }
}

struct GlobalV11Spinner: View {
    var body: some View {
        ProgressView().progressViewStyle(.circular).tint(GlobalV11Tokens.gold).scaleEffect(1.2)
    }
}

struct GlobalV11Progress: View {
    let fraction: Double
    let label: String
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(label).font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
                Spacer()
                Text("Demo progress").font(.jakarta(11)).foregroundStyle(GlobalV11Tokens.muted)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color(hex: 0x2C4156))
                    Capsule().fill(GlobalV11Tokens.gold).frame(width: geo.size.width * min(1, max(0, fraction)))
                }
            }
            .frame(height: 8)
        }
    }
}

struct GlobalV11ToastHost: View {
    let spec: GlobalV11ToastSpec?
    var onAction: () -> Void
    var onDismiss: () -> Void
    var noNav: Bool

    var body: some View {
        if let spec {
            VStack {
                Spacer()
                HStack(alignment: .top, spacing: 10) {
                    Text("•").foregroundStyle(fg(spec.id))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(spec.title).font(.jakarta(13, weight: .bold)).foregroundStyle(fg(spec.id))
                        Text(spec.copy).font(.jakarta(11)).foregroundStyle(fg(spec.id).opacity(0.9))
                    }
                    Spacer()
                    if let action = spec.action {
                        Button(action, action: onAction)
                            .font(.jakarta(12, weight: .bold))
                            .foregroundStyle(fg(spec.id))
                    }
                    Button("×", action: onDismiss)
                        .foregroundStyle(fg(spec.id))
                        .accessibilityLabel("Dismiss toast")
                }
                .padding(12)
                .background(bg(spec.id))
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(border(spec.id), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .padding(.horizontal, 12)
                .padding(.bottom, noNav ? 12 : 85)
            }
        }
    }

    private func bg(_ id: String) -> Color {
        if ["error", "validation", "session"].contains(id) { return Color(hex: 0x392535) }
        if ["warn", "warning", "partial", "permission", "duplicate", "access"].contains(id) { return Color(hex: 0x3C302A) }
        return Color(hex: 0x1A3044)
    }
    private func border(_ id: String) -> Color {
        if ["error", "validation", "session"].contains(id) { return Color(hex: 0xB56578) }
        if ["warn", "warning", "partial", "permission", "duplicate", "access"].contains(id) { return Color(hex: 0xA87848) }
        return Color(hex: 0x567C9C)
    }
    private func fg(_ id: String) -> Color {
        if ["error", "validation", "session"].contains(id) { return Color(hex: 0xFFD5DD) }
        if ["warn", "warning", "partial", "permission", "duplicate", "access"].contains(id) { return Color(hex: 0xFFE0B8) }
        return Color(hex: 0xD4EAFF)
    }
}

struct GlobalV11Sheet<Content: View>: View {
    let title: String
    var onClose: () -> Void
    @ViewBuilder var content: () -> Content
    @Environment(\.signedInSettingsObsidian) private var settingsObsidian

    var body: some View {
        ZStack(alignment: .bottom) {
            GlobalV11Tokens.overlay.ignoresSafeArea().onTapGesture(perform: onClose)
            VStack(alignment: .leading, spacing: 12) {
                Capsule().fill(Color(hex: 0x70869B)).frame(width: 36, height: 4).frame(maxWidth: .infinity)
                HStack {
                    Text(title).font(.jakarta(18, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
                    Spacer()
                    Button("×", action: onClose)
                        .font(.system(size: 22))
                        .foregroundStyle(GlobalV11Tokens.text)
                        .accessibilityLabel("Close sheet")
                }
                content()
            }
            .padding(16)
            .padding(.bottom, 48)
            .background(settingsObsidian ? UnifiedObsidian.raised : GlobalV11Tokens.sheet)
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        }
    }
}

struct GlobalV11AuthHeader: View {
    var showBack: Bool
    var onBack: () -> Void

    var body: some View {
        HStack {
            if showBack {
                Button(action: onBack) { Text("‹").font(.system(size: 22)).foregroundStyle(Color(hex: 0xE0EAFA)).frame(width: 37, height: 37) }
                    .accessibilityLabel("Back")
            } else {
                Color.clear.frame(width: 37, height: 37)
            }
            Spacer()
            Image("MomentraLogo").resizable().scaledToFit().frame(maxWidth: 112, maxHeight: 44).accessibilityLabel("Momentra")
            Spacer()
            Color.clear.frame(width: 37, height: 37)
        }
        .frame(height: 44)
        .padding(.horizontal, 8)
    }
}

struct GlobalV11TitledHeader: View {
    var onBack: () -> Void

    var body: some View {
        HStack {
            Button(action: onBack) { Text("‹").font(.system(size: 22)).foregroundStyle(Color(hex: 0xE0EAFA)).frame(width: 37, height: 37) }
                .accessibilityLabel("Back")
            Spacer()
            Image("MomentraLogo").resizable().scaledToFit().frame(maxWidth: 112, maxHeight: 44).accessibilityLabel("Momentra")
            Spacer()
            Color.clear.frame(width: 37, height: 37)
        }
        .frame(height: 44)
        .padding(.horizontal, 8)
    }
}

struct GlobalV11GroupHeader: View {
    var family: String?
    var title: String
    var onInvite: () -> Void
    var onAdd: () -> Void
    var onProfile: () -> Void
    var onContext: (String) -> Void
    var context: String = "Group"

    var body: some View {
        VStack(spacing: 8) {
            ZStack {
                Image("MomentraLogo").resizable().scaledToFit().frame(maxWidth: 112, maxHeight: 44).accessibilityLabel("Momentra")
                HStack {
                    Button(action: onInvite) { GlobalV11Glyph(kind: "qr", color: Color(hex: 0xE0EAFA), size: 18) }.accessibilityLabel("Join or invite")
                    Spacer()
                    Button(action: onAdd) { GlobalV11Glyph(kind: "add", color: Color(hex: 0xE0EAFA), size: 18) }.accessibilityLabel("New Moment")
                    Button(action: onProfile) { GlobalV11Glyph(kind: "profile", color: Color(hex: 0xE0EAFA), size: 18) }.accessibilityLabel("App settings")
                }
                .padding(.horizontal, 8)
            }
            .frame(height: 44)
            HStack(spacing: 3) {
                pill("Personal", GlobalV11Tokens.personal)
                pill("Group", GlobalV11Tokens.group)
                pill("Business", GlobalV11Tokens.business)
            }
            .padding(4)
            .background(Color(hex: 0x142438))
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(family == nil ? "GROUP · NO ACTIVE MOMENT" : "GROUP · \(family!.uppercased())")
                        .font(.jakarta(10))
                        .tracking(1)
                        .foregroundStyle(Color(hex: 0xAFC1D2))
                    Text(title).font(.jakarta(15, weight: .bold)).foregroundStyle(GlobalV11Tokens.text)
                }
                Spacer()
                Text("⌄").foregroundStyle(GlobalV11Tokens.muted)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(Color(hex: 0x142438))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: 0x293E52), lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .padding(.horizontal, 4)
        .background(GlobalV11Tokens.phoneBg)
    }

    private func pill(_ name: String, _ fill: Color) -> some View {
        let on = context == name
        return Button {
            onContext(name)
        } label: {
            Text(name)
                .font(.jakarta(13, weight: on ? .bold : .regular))
                .foregroundStyle(on ? Color(hex: 0x251C3D) : Color(hex: 0xB6C6D8))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
                .background(on ? fill : Color.clear)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct GlobalV11BottomNav: View {
    var selected: String
    var onTab: (String) -> Void

    var body: some View {
        HStack(alignment: .bottom) {
            ForEach(["Pulse", "Moments", "Add", "Life", "Memory"], id: \.self) { tab in
                let on = selected == tab
                Button {
                    onTab(tab)
                } label: {
                    VStack(spacing: 4) {
                        if tab == "Add" {
                            Text("+")
                                .font(.system(size: 22, weight: .bold))
                                .foregroundStyle(Color(hex: 0x241E36))
                                .frame(width: 48, height: 48)
                                .background(GlobalV11Tokens.group)
                                .clipShape(Circle())
                                .offset(y: -10)
                        } else {
                            Text(String(tab.prefix(1)))
                                .font(.system(size: 16))
                                .foregroundStyle(on ? GlobalV11Tokens.group : Color(hex: 0xDCE7F4))
                        }
                        Text(tab)
                            .font(.jakarta(11))
                            .foregroundStyle(on ? GlobalV11Tokens.group : Color(hex: 0xDCE7F4))
                    }
                    .frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(tab == "Add" ? "Quick Adds" : tab)
            }
        }
        .padding(.horizontal, 2)
        .padding(.vertical, 9)
        .background(GlobalV11Tokens.navBar)
    }
}

struct GlobalV11Scroll<Content: View>: View {
    @ViewBuilder var content: () -> Content
    @Environment(\.signedInSettingsObsidian) private var settingsObsidian
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0, content: content)
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(settingsObsidian ? UnifiedObsidian.canvas : GlobalV11Tokens.phoneBg)
    }
}

extension Array {
    func chunked(_ size: Int) -> [[Element]] {
        stride(from: 0, to: count, by: size).map { Array(self[$0..<Swift.min($0 + size, count)]) }
    }
}
