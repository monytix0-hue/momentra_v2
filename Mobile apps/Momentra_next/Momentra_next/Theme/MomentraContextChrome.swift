import SwiftUI
import UIKit

struct MomentraContextChrome {
    let theme: DesignSystemThemeId
    let context: AppContextKind
    let eyebrow: String
    let accent: Color

    static let personal = MomentraContextChrome(
        theme: .personal,
        context: .personal,
        eyebrow: "PERSONAL / MOMENTRA",
        accent: MomentraTokens.personal
    )
    static let group = MomentraContextChrome(
        theme: .group,
        context: .group,
        eyebrow: "GROUP / MOMENTRA",
        accent: MomentraTokens.group
    )
    static let business = MomentraContextChrome(
        theme: .business,
        context: .business,
        eyebrow: "BUSINESS / MOMENTRA",
        accent: MomentraTokens.business
    )
}

struct MomentraContextCard<Content: View>: View {
    let chrome: MomentraContextChrome
    var action: (() -> Void)? = nil
    @ViewBuilder var content: () -> Content

    var body: some View {
        let inner = VStack(alignment: .leading, spacing: 4) { content() }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background {
                AmbientDefaultCardBackground(appearance: AmbientDarkC.of(chrome.context))
            }
        if let action {
            Button(action: action) { inner }.buttonStyle(.plain)
        } else {
            inner
        }
    }
}

struct MomentraContextChipRow: View {
    let chrome: MomentraContextChrome
    let labels: [String]
    let selected: String
    var verticalPadding: CGFloat = 4
    var onSelect: (String) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 7) {
                ForEach(labels, id: \.self) { label in
                    let on = label == selected
                    Button { onSelect(label) } label: {
                        Text(label)
                            .font(.jakarta(12))
                            .foregroundStyle(on ? MomentraTokens.inkOnAccent : MomentraTokens.text)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(on ? chrome.accent : UnifiedObsidian.control)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(label)
                }
            }
        }
        .padding(.vertical, verticalPadding)
    }
}

struct MomentraContextField: View {
    let label: String
    @Binding var value: String
    var placeholder: String = ""
    var labelColor: Color = MomentraTokens.muted
    var bordered: Bool = false
    var valueSize: CGFloat = 15
    var labelWeight: Font.Weight = .regular

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12, weight: labelWeight)).foregroundStyle(labelColor)
            Group {
                if bordered {
                    TextField("", text: $value, prompt: Text(placeholder).foregroundStyle(UnifiedObsidian.textSecondary.opacity(0.7)))
                } else {
                    TextField(placeholder.isEmpty ? label : placeholder, text: $value)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 12)
            .background(UnifiedObsidian.control)
            .overlay {
                if bordered {
                    RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous)
                        .stroke(UnifiedObsidian.border, lineWidth: 1)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: bordered ? MomentraTokens.Radius.control : 14, style: .continuous))
            .foregroundStyle(MomentraTokens.text)
            .font(.jakarta(valueSize))
        }
        .padding(.vertical, bordered ? 6 : 0)
    }
}

struct MomentraContextSelector: View {
    let chrome: MomentraContextChrome
    let label: String
    let value: String
    var labelColor: Color = MomentraTokens.muted
    var valueColor: Color = MomentraTokens.text
    var chevronColor: Color = MomentraTokens.muted
    var labelWeight: Font.Weight = .regular
    var action: () -> Void
    var icon: AnyView

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12, weight: labelWeight)).foregroundStyle(labelColor)
            Button(action: action) {
                HStack(spacing: 12) {
                    icon
                    Text(value.isEmpty ? "Choose" : value).foregroundStyle(valueColor).font(.jakarta(15))
                    Spacer()
                    Text("›").foregroundStyle(chevronColor)
                }
                .padding(12)
                .background(UnifiedObsidian.control)
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(UnifiedObsidian.border, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }
}

struct MomentraContextProgressBar: View {
    let progress: CGFloat
    let fill: Color
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var shown: CGFloat = 0

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(Color(hex: 0x285853))
                Capsule().fill(fill).frame(width: geo.size.width * min(max(shown, 0), 1))
            }
        }
        .frame(height: 6)
        .onAppear {
            if reduce { shown = progress } else { withAnimation(.easeInOut(duration: 0.4)) { shown = progress } }
        }
        .onChange(of: progress) { _, value in
            if reduce { shown = value } else { withAnimation(.easeInOut(duration: 0.4)) { shown = value } }
        }
    }
}

struct MomentraContextCalendarPicker: View {
    let chrome: MomentraContextChrome
    @Binding var selection: Date

    var body: some View {
        DatePicker("Date", selection: $selection, displayedComponents: .date)
            .datePickerStyle(.graphical)
            .tint(chrome.accent)
            .colorScheme(.dark)
            .labelsHidden()
            .padding(8)
            .background(UnifiedObsidian.raised)
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(UnifiedObsidian.border, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .momentraTheme(chrome.theme)
    }
}

struct MomentraContextDateValueRow: View {
    let chrome: MomentraContextChrome
    let label: String
    @Binding var date: Date
    @State private var open = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            Button {
                open.toggle()
            } label: {
                HStack(spacing: 12) {
                    PersonalCatalogueIcon(name: "ic_cat_semantic_calendar", tint: chrome.accent, size: 22)
                    Text(personalIsoLocalDate(date))
                        .foregroundStyle(MomentraTokens.text)
                        .font(.jakarta(15))
                    Spacer()
                    Text("›").foregroundStyle(MomentraTokens.muted)
                }
                .padding(12)
                .background(UnifiedObsidian.control)
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(UnifiedObsidian.border, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
            if open {
                MomentraContextCalendarPicker(chrome: chrome, selection: $date)
                MomentraPrimaryButton(title: "Use this date", accent: chrome.accent) {
                    open = false
                }
            }
        }
    }
}

struct MomentraContextDateRow: View {
    let chrome: MomentraContextChrome
    let label: String
    @Binding var value: String
    @State private var open = false
    @State private var picked = Date()

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            Button {
                picked = personalLocalDate(value) ?? Date()
                open = true
            } label: {
                HStack(spacing: 12) {
                    PersonalCatalogueIcon(name: "ic_cat_semantic_calendar", tint: chrome.accent, size: 22)
                    Text(personalIsoLocalDate(value) ?? (value.isEmpty ? "Choose" : value))
                        .foregroundStyle(MomentraTokens.text)
                        .font(.jakarta(15))
                    Spacer()
                    Text("›").foregroundStyle(MomentraTokens.muted)
                }
                .padding(12)
                .background(UnifiedObsidian.control)
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(UnifiedObsidian.border, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
            if open {
                MomentraContextCalendarPicker(chrome: chrome, selection: $picked)
                MomentraPrimaryButton(title: "Use this date", accent: chrome.accent) {
                    value = personalIsoLocalDate(picked)
                    open = false
                }
            }
        }
    }
}

struct MomentraContextSheet<Content: View, Footer: View, Illustration: View, HeaderExtra: View>: View {
    let chrome: MomentraContextChrome
    let title: String
    var onClose: () -> Void
    var rise: Bool = false
    var keyboardInset: Bool = false
    var bottomPad: CGFloat = 20
    var roundAllCorners: Bool = true
    var footerVisible: Bool = true
    @ViewBuilder var illustration: () -> Illustration
    @ViewBuilder var headerExtra: () -> HeaderExtra
    @ViewBuilder var footer: () -> Footer
    @ViewBuilder var content: () -> Content

    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var risen = false
    @State private var keyboardHeight: CGFloat = 0

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .bottom) {
                MomentraTokens.overlay.ignoresSafeArea().onTapGesture(perform: onClose)
                sheetColumn(geo: geo)
                    // Lift entire sheet (including Save footer) above the keyboard.
                    .padding(.bottom, max(geo.safeAreaInsets.bottom, bottomPad) + (keyboardInset ? keyboardHeight : 0))
                    .background(UnifiedObsidian.raised)
                    .modifier(MomentraContextSheetClip(roundAllCorners: roundAllCorners))
                    .offset(y: rise && !risen ? 48 : 0)
                    .onAppear {
                        if !rise { return }
                        if reduce { risen = true } else { withAnimation(.easeOut(duration: 0.2)) { risen = true } }
                    }
            }
        }
        .ignoresSafeArea()
        .momentraTheme(chrome.theme)
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)) { note in
            guard keyboardInset else { return }
            let end = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect) ?? .zero
            let screenH = UIScreen.main.bounds.height
            let visible = max(0, screenH - end.origin.y)
            withAnimation(.easeOut(duration: 0.2)) { keyboardHeight = visible }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            guard keyboardInset else { return }
            withAnimation(.easeOut(duration: 0.2)) { keyboardHeight = 0 }
        }
    }

    @ViewBuilder
    private func sheetColumn(geo: GeometryProxy) -> some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 8) {
                Capsule().fill(UnifiedObsidian.textSecondary.opacity(0.45)).frame(width: 38, height: 4).frame(maxWidth: .infinity)
                HStack(alignment: .center, spacing: 8) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(chrome.eyebrow).font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
                        Text(title).font(.jakarta(20, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    }
                    Spacer()
                    illustration()
                    Button(action: onClose) {
                        Text("✕")
                            .font(.jakarta(16, weight: .semibold))
                            .foregroundStyle(MomentraTokens.text)
                            .frame(width: 36, height: 36)
                            .background(UnifiedObsidian.control)
                            .overlay(Circle().stroke(UnifiedObsidian.border, lineWidth: 1))
                            .clipShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Close")
                }
                headerExtra()
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 8)
            .background(UnifiedObsidian.raised)
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    content()
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 8)
            }
            if footerVisible {
                footer()
                    .padding(.horizontal, 18)
                    .padding(.vertical, 12)
                    .frame(maxWidth: .infinity)
                    .background(UnifiedObsidian.raised)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(maxHeight: geo.size.height * 0.88)
    }
}

private struct MomentraContextSheetClip: ViewModifier {
    let roundAllCorners: Bool

    func body(content: Content) -> some View {
        if roundAllCorners {
            content.clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous))
        } else {
            content.clipShape(UnevenRoundedRectangle(topLeadingRadius: 26, bottomLeadingRadius: 0, bottomTrailingRadius: 0, topTrailingRadius: 26, style: .continuous))
        }
    }
}
