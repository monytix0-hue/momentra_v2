import SwiftUI

struct PersonalPage<Content: View>: View {
    @ViewBuilder var content: () -> Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                content()
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 16)
        }
    }
}

struct PersonalH1: View {
    let text: String
    var body: some View {
        Text(text).font(.jakarta(28, weight: .bold)).foregroundStyle(MomentraTokens.text)
    }
}

struct PersonalHeading: View {
    let title: String
    let subtitle: String
    var onGear: () -> Void
    var body: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 4) {
                PersonalH1(text: title)
                PersonalMuted(text: subtitle)
            }
            Spacer()
            Button(action: onGear) {
                PersonalCatalogueIcon(name: "ic_cat_semantic_tool", tint: MomentraTokens.text, size: 16)
                    .frame(width: 36, height: 36)
                    .background(UnifiedObsidian.control)
                    .clipShape(Circle())
            }
            .accessibilityLabel("Personal settings")
        }
    }
}

struct PersonalMuted: View {
    let text: String
    var body: some View {
        Text(text).font(.jakarta(14)).foregroundStyle(MomentraTokens.muted)
    }
}

struct PersonalInlineError: View {
    let text: String
    var onRetry: () -> Void
    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            Text(text)
                .font(.jakarta(12))
                .foregroundStyle(Color(hex: 0xFF9CAE))
            Button("Retry", action: onRetry)
                .font(.jakarta(12, weight: .semibold))
                .foregroundStyle(MomentraTokens.personal)
                .buttonStyle(.plain)
            Spacer(minLength: 0)
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
    }
}

struct PersonalH2: View {
    let text: String
    var body: some View {
        Text(text).font(.jakarta(20, weight: .bold)).foregroundStyle(MomentraTokens.text).padding(.top, 8)
    }
}

struct PersonalCard<Content: View>: View {
    var action: (() -> Void)? = nil
    @ViewBuilder var content: () -> Content
    var body: some View {
        MomentraContextCard(chrome: .personal, action: action, content: content)
    }
}

struct PersonalChipRow: View {
    let labels: [String]
    let selected: String
    var onSelect: (String) -> Void
    var body: some View {
        MomentraContextChipRow(chrome: .personal, labels: labels, selected: selected, verticalPadding: 4, onSelect: onSelect)
    }
}

struct PersonalGhostButton: View {
    let label: String
    var action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.jakarta(15, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(UnifiedObsidian.control)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct PersonalEmptyState: View {
    let title: String
    let bodyText: String
    let action: String
    var onAction: () -> Void
    var body: some View {
        PersonalCard {
            Text(title).font(.jakarta(18, weight: .semibold)).foregroundStyle(MomentraTokens.text)
            PersonalMuted(text: bodyText)
            MomentraPrimaryButton(title: action, accent: MomentraTokens.personal, action: onAction)
        }
    }
}

struct PersonalField: View {
    let label: String
    @Binding var value: String
    var placeholder: String = ""
    var body: some View {
        MomentraContextField(label: label, value: $value, placeholder: placeholder)
    }
}

func personalIsoLocalDate(_ date: Date) -> String {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone.current
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
}

func personalLocalDate(_ raw: String) -> Date? {
    let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if text.isEmpty { return nil }
    let iso = DateFormatter()
    iso.calendar = Calendar(identifier: .gregorian)
    iso.locale = Locale(identifier: "en_US_POSIX")
    iso.timeZone = TimeZone.current
    iso.dateFormat = "yyyy-MM-dd"
    if text.count >= 10, let day = iso.date(from: String(text.prefix(10))) { return day }
    let mdy = DateFormatter()
    mdy.calendar = Calendar(identifier: .gregorian)
    mdy.locale = Locale(identifier: "en_US_POSIX")
    mdy.timeZone = TimeZone.current
    mdy.dateFormat = "M/d/yyyy"
    return mdy.date(from: text)
}

func personalIsoLocalDate(_ raw: String) -> String? {
    personalLocalDate(raw).map(personalIsoLocalDate)
}

func personalOffsetDateTime(_ raw: String) -> String? {
    let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    if text.isEmpty { return nil }
    if text.contains("T") { return text }
    guard let day = personalIsoLocalDate(text) else { return nil }
    return "\(day)T00:00:00.000Z"
}

func personalOffsetDateTime(_ date: Date) -> String {
    personalOffsetDateTime(personalIsoLocalDate(date)) ?? "\(personalIsoLocalDate(date))T00:00:00.000Z"
}

struct PersonalCalendarPicker: View {
    @Binding var selection: Date
    var body: some View {
        MomentraContextCalendarPicker(chrome: .personal, selection: $selection)
    }
}

struct PersonalDateValueRow: View {
    let label: String
    @Binding var date: Date
    var body: some View {
        MomentraContextDateValueRow(chrome: .personal, label: label, date: $date)
    }
}

struct PersonalDateRow: View {
    let label: String
    @Binding var value: String
    var body: some View {
        MomentraContextDateRow(chrome: .personal, label: label, value: $value)
    }
}

struct PersonalSelector: View {
    let label: String
    let value: String
    var icon: String = "ic_cat_semantic_tag"
    var action: () -> Void
    var body: some View {
        MomentraContextSelector(
            chrome: .personal,
            label: label,
            value: value,
            action: action,
            icon: AnyView(PersonalCatalogueIcon(name: icon, tint: MomentraTokens.personal, size: 22))
        )
    }
}

struct PersonalAmountChips: View {
    let amount: String
    var onAmount: (String) -> Void
    var body: some View {
        HStack(spacing: 7) {
            ForEach([100, 200, 500, 1000], id: \.self) { n in
                Button {
                    let cur = Double(amount) ?? 0
                    onAmount(String(cur + Double(n)).replacingOccurrences(of: ".0", with: ""))
                } label: {
                    Text("+\(n)")
                        .font(.jakarta(12, weight: .bold))
                        .foregroundStyle(MomentraTokens.text)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(UnifiedObsidian.control)
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(UnifiedObsidian.border, lineWidth: 1))
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }.buttonStyle(.plain)
            }
            Button { onAmount("") } label: {
                Text("Clear")
                    .font(.jakarta(12, weight: .bold))
                    .foregroundStyle(MomentraTokens.muted)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(UnifiedObsidian.control)
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(UnifiedObsidian.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }.buttonStyle(.plain)
        }
        .padding(.vertical, 4)
    }
}

struct PersonalModeGrid: View {
    let modes: [(String, String)]
    let selected: String
    var columns: Int
    var onMode: (String) -> Void
    var body: some View {
        let grid = Array(repeating: GridItem(.flexible(), spacing: 8), count: columns)
        LazyVGrid(columns: grid, spacing: 8) {
            ForEach(modes, id: \.0) { type, label in
                let on = type == selected
                Button { onMode(type) } label: {
                    VStack(spacing: 4) {
                        PersonalCatalogueIcon(name: PersonalQAIcons.catalogue(type), tint: on ? MomentraTokens.personal : MomentraTokens.text, size: 22)
                        Text(label).font(.jakarta(11)).foregroundStyle(on ? MomentraTokens.personal : MomentraTokens.text)
                    }
                    .frame(maxWidth: .infinity, minHeight: 58)
                    .background(on ? MomentraTokens.personal.opacity(0.18) : UnifiedObsidian.control)
                    .overlay(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(on ? MomentraTokens.personal : UnifiedObsidian.border, lineWidth: on ? 2 : 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }.buttonStyle(.plain)
            }
        }
        .padding(.bottom, 8)
    }
}

struct PersonalAddAccountLink: View {
    var label: String = "+ Add account"
    var action: () -> Void
    var body: some View {
        Button(label, action: action)
            .font(.jakarta(14, weight: .semibold))
            .foregroundStyle(MomentraTokens.personal)
            .padding(.vertical, 8)
            .buttonStyle(.plain)
    }
}

struct PersonalSheet<Content: View, Footer: View>: View {
    let title: String
    var scene: String? = nil
    var onClose: () -> Void
    @ViewBuilder var footer: () -> Footer
    @ViewBuilder var content: () -> Content

    init(title: String, scene: String? = nil, onClose: @escaping () -> Void, @ViewBuilder content: @escaping () -> Content) where Footer == EmptyView {
        self.title = title
        self.scene = scene
        self.onClose = onClose
        self.footer = { EmptyView() }
        self.content = content
    }

    init(title: String, scene: String? = nil, onClose: @escaping () -> Void, @ViewBuilder footer: @escaping () -> Footer, @ViewBuilder content: @escaping () -> Content) {
        self.title = title
        self.scene = scene
        self.onClose = onClose
        self.footer = footer
        self.content = content
    }

    var body: some View {
        MomentraContextSheet(
            chrome: .personal,
            title: title,
            onClose: onClose,
            keyboardInset: true,
            bottomPad: 20,
            roundAllCorners: true,
            footerVisible: true,
            illustration: {
                if let scene {
                    PersonalFloatIllustration(id: scene).frame(width: 105, height: 65)
                }
            },
            headerExtra: { EmptyView() },
            footer: footer,
            content: content
        )
    }
}

struct PersonalCaptureStudioCard: View {
    var body: some View {
        HStack(alignment: .center, spacing: 12) {
            PersonalFloatIllustration(id: "heart")
                .frame(width: 80, height: 80)
            VStack(alignment: .leading, spacing: 4) {
                Text("Little things count.")
                    .font(.jakarta(28, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
                Text("Capture your everyday moments into something worth remembering.")
                    .font(.jakarta(14))
                    .foregroundStyle(MomentraTokens.muted)
                    .lineSpacing(4)
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .background(UnifiedObsidian.raised)
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
    }
}

func personalIsoDate(_ date: Date) -> String {
    ISO8601DateFormatter().string(from: date)
}

func personalAmountOk(_ amount: String, allowZero: Bool) -> Bool {
    // Blank amount is a full refund / optional amount path when allowZero is true.
    if amount.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return allowZero }
    guard amount.range(of: #"^\d+(\.\d{1,4})?$"#, options: .regularExpression) != nil else { return false }
    let n = Double(amount) ?? -1
    return allowZero ? n >= 0 : n > 0
}
