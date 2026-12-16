import SwiftUI

struct PersonalPage<Content: View>: View {
    @ViewBuilder var content: () -> Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                content()
            }
            .padding(.vertical, 8)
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
                    .background(MomentraTokens.sheet)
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
        let inner = VStack(alignment: .leading, spacing: 4) { content() }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background(MomentraTokens.sheet)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        if let action {
            Button(action: action) { inner }.buttonStyle(.plain)
        } else {
            inner
        }
    }
}

struct PersonalChipRow: View {
    let labels: [String]
    let selected: String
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
                            .background(on ? MomentraTokens.personal : MomentraTokens.card)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(label)
                }
            }
        }
        .padding(.vertical, 4)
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
                .background(MomentraTokens.card)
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
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            TextField(placeholder.isEmpty ? label : placeholder, text: $value)
                .padding(12)
                .background(MomentraTokens.sheet)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .foregroundStyle(MomentraTokens.text)
                .font(.jakarta(15))
        }
    }
}

struct PersonalSelector: View {
    let label: String
    let value: String
    var icon: String = "ic_cat_semantic_tag"
    var action: () -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            Button(action: action) {
                HStack(spacing: 12) {
                    PersonalCatalogueIcon(name: icon, tint: MomentraTokens.personal, size: 22)
                    Text(value.isEmpty ? "Choose" : value).foregroundStyle(MomentraTokens.text).font(.jakarta(15))
                    Spacer()
                    Text("›").foregroundStyle(MomentraTokens.muted)
                }
                .padding(12)
                .background(MomentraTokens.card)
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(MomentraTokens.border, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
        }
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
                        .background(MomentraTokens.card)
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(MomentraTokens.border, lineWidth: 1))
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }.buttonStyle(.plain)
            }
            Button { onAmount("") } label: {
                Text("Clear")
                    .font(.jakarta(12, weight: .bold))
                    .foregroundStyle(MomentraTokens.muted)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(MomentraTokens.card)
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(MomentraTokens.border, lineWidth: 1))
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
                    .background(on ? MomentraTokens.qaChoiceOn : MomentraTokens.qaChoice)
                    .overlay(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(on ? MomentraTokens.personal : MomentraTokens.border, lineWidth: on ? 2 : 1)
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
        GeometryReader { geo in
            ZStack(alignment: .bottom) {
                MomentraTokens.overlay.ignoresSafeArea().onTapGesture(perform: onClose)
                VStack(spacing: 0) {
                    VStack(alignment: .leading, spacing: 8) {
                        Capsule().fill(Color(hex: 0x526B80)).frame(width: 38, height: 4).frame(maxWidth: .infinity)
                        HStack(alignment: .center, spacing: 8) {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("PERSONAL / MOMENTRA").font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
                                Text(title).font(.jakarta(20, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                            }
                            Spacer()
                            if let scene {
                                PersonalFloatIllustration(id: scene).frame(width: 105, height: 65)
                            }
                            Button(action: onClose) {
                                Text("✕")
                                    .font(.jakarta(16, weight: .semibold))
                                    .foregroundStyle(MomentraTokens.text)
                                    .frame(width: 36, height: 36)
                                    .background(MomentraTokens.card)
                                    .overlay(Circle().stroke(MomentraTokens.border, lineWidth: 1))
                                    .clipShape(Circle())
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Close")
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
                    .padding(.bottom, 8)
                    .background(MomentraTokens.sheetFill)
                    ScrollView {
                        VStack(alignment: .leading, spacing: 8) {
                            content()
                        }
                        .padding(.horizontal, 18)
                        .padding(.vertical, 8)
                    }
                    footer()
                        .padding(.horizontal, 18)
                        .padding(.vertical, 12)
                        .frame(maxWidth: .infinity)
                        .background(MomentraTokens.sheetFill)
                }
                .frame(maxWidth: .infinity)
                .frame(maxHeight: geo.size.height * 0.88)
                .padding(.bottom, max(geo.safeAreaInsets.bottom, 20))
                .background(MomentraTokens.sheetFill)
                .clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous))
            }
        }
        .ignoresSafeArea()
    }
}

func personalIsoDate(_ date: Date) -> String {
    ISO8601DateFormatter().string(from: date)
}

func personalAmountOk(_ amount: String, allowZero: Bool) -> Bool {
    guard amount.range(of: #"^\d+(\.\d{1,4})?$"#, options: .regularExpression) != nil else { return false }
    let n = Double(amount) ?? -1
    return allowZero ? n >= 0 : n > 0
}
