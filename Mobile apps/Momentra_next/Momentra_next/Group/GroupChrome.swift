import SwiftUI

struct GroupPage<Content: View>: View {
    @ViewBuilder var content: () -> Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) { content() }
                .padding(.vertical, 8)
        }
    }
}

struct GroupH1: View {
    let text: String
    var body: some View { Text(text).font(.jakarta(28, weight: .bold)).foregroundStyle(MomentraTokens.text) }
}

struct GroupMuted: View {
    let text: String
    var body: some View { Text(text).font(.jakarta(14)).foregroundStyle(MomentraTokens.muted) }
}

struct GroupSheetMuted: View {
    let text: String
    var body: some View { Text(text).font(.jakarta(14)).foregroundStyle(UnifiedObsidian.textSecondary) }
}

struct GroupH2: View {
    let text: String
    var body: some View { Text(text).font(.jakarta(20, weight: .bold)).foregroundStyle(MomentraTokens.text).padding(.top, 8) }
}

struct GroupHeading: View {
    let title: String
    let subtitle: String
    var onGear: () -> Void
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                GroupH1(text: title)
                GroupMuted(text: subtitle)
            }
            Spacer()
            Button(action: onGear) {
                PersonalCatalogueIcon(name: "ic_cat_semantic_tool", tint: MomentraTokens.text, size: 16)
                    .frame(width: 36, height: 36)
                    .background(MomentraTokens.sheet)
                    .clipShape(Circle())
            }
            .accessibilityLabel("Trip settings")
        }
    }
}

struct GroupCard<Content: View>: View {
    var action: (() -> Void)? = nil
    @ViewBuilder var content: () -> Content
    var body: some View {
        MomentraContextCard(chrome: .group, action: action, content: content)
    }
}

struct GroupChipRow: View {
    let labels: [String]
    let selected: String
    var onSelect: (String) -> Void
    var body: some View {
        MomentraContextChipRow(chrome: .group, labels: labels, selected: selected, verticalPadding: 0, onSelect: onSelect)
    }
}

struct GroupProgressBar: View {
    let progress: CGFloat
    var body: some View {
        MomentraContextProgressBar(progress: progress, fill: MomentraTokens.group)
    }
}

struct GroupSpendRing: View {
    let percent: CGFloat
    let caption: String
    var body: some View {
        ZStack {
            Circle().stroke(Color(hex: 0x285853), lineWidth: 10)
            Circle().trim(from: 0, to: min(max(percent, 0), 1))
                .stroke(MomentraTokens.group, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text("\(Int(percent * 100))%").font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.text)
                Text(caption).font(.jakarta(10)).foregroundStyle(MomentraTokens.muted)
            }
        }
        .frame(width: 106, height: 106)
    }
}

struct GroupSurfaceStrip: View {
    let items: [(String, String)]
    var onOpen: (String) -> Void
    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(items, id: \.0) { id, label in
                    Button { onOpen(id) } label: {
                        HStack(spacing: 6) {
                            GroupCatalogueIcon(key: id, size: 16)
                            Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                        }
                        .padding(.horizontal, 10).padding(.vertical, 8)
                        .background(UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }.buttonStyle(.plain)
                }
            }
        }
    }
}

struct GroupAmountChips: View {
    let currency: String
    var onAmount: (String) -> Void
    var body: some View {
        let presets = currency.uppercased() == "INR" ? [100, 500, 1000, 2000] : [10, 25, 50, 100]
        HStack(spacing: 7) {
            ForEach(presets, id: \.self) { n in
                Button(MoneyFormat.grouped(Double(n))) { onAmount("\(n)") }
                    .font(.jakarta(12, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
                    .padding(.horizontal, 12).padding(.vertical, 8)
                    .background(UnifiedObsidian.control)
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(UnifiedObsidian.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            Button("Clear") { onAmount("") }
                .font(.jakarta(12))
                .foregroundStyle(MomentraTokens.text)
                .padding(.horizontal, 12).padding(.vertical, 8)
                .background(UnifiedObsidian.control)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
    }
}

struct GroupModeGrid: View {
    let modes: [String]
    let selected: String
    var onSelect: (String) -> Void
    var body: some View {
        ForEach(Array(stride(from: 0, to: modes.count, by: 3)), id: \.self) { i in
            HStack {
                ForEach(modes[i..<min(i + 3, modes.count)], id: \.self) { mode in
                    Button { onSelect(mode) } label: {
                        VStack(spacing: 6) {
                            GroupCatalogueIcon(key: mode, tint: mode == selected ? MomentraTokens.group : MomentraTokens.text)
                            Text(mode).font(.jakarta(11)).foregroundStyle(mode == selected ? MomentraTokens.group : MomentraTokens.text)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(10)
                        .background(mode == selected ? MomentraTokens.group.opacity(0.18) : UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }.buttonStyle(.plain)
                }
            }
        }
    }
}

struct GroupReturnBar: View {
    var onReturn: () -> Void
    var body: some View {
        Button(action: onReturn) {
            VStack(alignment: .leading, spacing: 4) {
                Text("‹ Back to trip setup").font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.group)
                GroupMuted(text: "Changes saved here stay in your draft")
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(12)
            .background(UnifiedObsidian.control)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }.buttonStyle(.plain)
    }
}

struct GroupDraftBanner: View {
    let title: String
    var onResume: () -> Void
    var body: some View {
        Button(action: onResume) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    GroupMuted(text: "TRIP DRAFT")
                    Text(title.isEmpty ? "Untitled trip" : title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                }
                Spacer()
                Text("Resume ›").foregroundStyle(MomentraTokens.group)
            }
            .padding(14)
            .background(Color(hex: 0x35294E))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }.buttonStyle(.plain)
    }
}

struct GroupField: View {
    let label: String
    @Binding var value: String
    var placeholder: String = ""
    var body: some View {
        MomentraContextField(
            label: label,
            value: $value,
            placeholder: placeholder,
            labelColor: UnifiedObsidian.textSecondary,
            bordered: true,
            valueSize: 16,
            labelWeight: .medium
        )
    }
}

struct GroupSelector: View {
    let label: String
    let value: String
    var icon: String = "people"
    var action: () -> Void
    var body: some View {
        MomentraContextSelector(
            chrome: .group,
            label: label,
            value: value,
            labelColor: UnifiedObsidian.textSecondary,
            valueColor: UnifiedObsidian.textPrimary,
            chevronColor: UnifiedObsidian.textSecondary,
            labelWeight: .medium,
            action: action,
            icon: AnyView(GroupCatalogueIcon(key: icon, size: 22))
        )
    }
}

struct GroupTicketRow: View {
    let title: String
    let subtitle: String
    var action: (() -> Void)? = nil
    var body: some View {
        let inner = HStack(spacing: 12) {
            GroupCatalogueIcon(key: "tickets", size: 20)
                .frame(width: 42, height: 42)
                .background(UnifiedObsidian.raised)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: subtitle)
            }
            Spacer()
            Text("›").foregroundStyle(MomentraTokens.muted)
        }
        .padding(14)
        .background(UnifiedObsidian.control)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        if let action { Button(action: action) { inner }.buttonStyle(.plain) } else { inner }
    }
}

struct GroupSheet<Content: View, Footer: View>: View {
    let title: String
    var scene: String? = nil
    var returnToSetup: (() -> Void)? = nil
    var onClose: () -> Void
    @ViewBuilder var footer: () -> Footer
    @ViewBuilder var content: () -> Content

    init(title: String, scene: String? = nil, returnToSetup: (() -> Void)? = nil, onClose: @escaping () -> Void, @ViewBuilder content: @escaping () -> Content) where Footer == EmptyView {
        self.title = title; self.scene = scene; self.returnToSetup = returnToSetup; self.onClose = onClose; self.footer = { EmptyView() }; self.content = content
    }

    init(title: String, scene: String? = nil, returnToSetup: (() -> Void)? = nil, onClose: @escaping () -> Void, @ViewBuilder footer: @escaping () -> Footer, @ViewBuilder content: @escaping () -> Content) {
        self.title = title; self.scene = scene; self.returnToSetup = returnToSetup; self.onClose = onClose; self.footer = footer; self.content = content
    }

    var body: some View {
        MomentraContextSheet(
            chrome: .group,
            title: title,
            onClose: onClose,
            rise: true,
            bottomPad: 48,
            roundAllCorners: false,
            footerVisible: Footer.self != EmptyView.self,
            illustration: {
                if let scene { PersonalFloatIllustration(id: scene).frame(width: 105, height: 65) }
            },
            headerExtra: {
                if let returnToSetup { GroupReturnBar(onReturn: returnToSetup) }
            },
            footer: footer,
            content: content
        )
    }
}
