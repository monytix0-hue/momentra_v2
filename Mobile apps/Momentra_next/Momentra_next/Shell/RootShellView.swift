import SwiftUI
import UIKit

struct RootShellView: View {
    let identity: BootstrapIdentity?
    let onSignOut: () -> Void
    var onOpenSettings: () -> Void = {}
    var hideBalances: Bool = false
    var initialContext: AppContextKind = .personal

    @State private var context: AppContextKind = .personal
    @State private var didApplyInitialContext = false
    @State private var destination: ShellDestination = .pulse
    @State private var headerAction: String?
    @State private var headerAdd = false
    @State private var headerInvite = false
    @StateObject private var personalRepo = PersonalRepository()
    @StateObject private var groupRepo = GroupRepository()
    @StateObject private var groupSession = GlobalV11Session(screenId: "noGroups", preview: false)

    private var accent: Color {
        switch context {
        case .personal: MomentraTokens.personal
        case .group: MomentraTokens.group
        case .business: MomentraTokens.business
        }
    }

    private var appearance: AmbientAppearance { AmbientDarkC.of(context) }

    private var themeId: DesignSystemThemeId {
        switch context {
        case .personal: .personal
        case .group: .group
        case .business: .business
        }
    }

    var body: some View {
        TabView(selection: $destination) {
            ForEach(ShellDestination.allCases) { dest in
                tabPage(for: dest)
                    .tag(dest)
                    .tabItem {
                        Label(dest.rawValue, image: dest.tabAssetName)
                    }
            }
        }
        .tint(accent)
        .modifier(MomentraNativeTabBarChrome())
        .onAppear { MomentraNativeTabBarAppearance.configure(accent: accent) }
        .onChange(of: context) { _, _ in
            MomentraNativeTabBarAppearance.configure(accent: accent)
            if context == .group {
                syncGroupRoot(for: destination)
            }
        }
        .onChange(of: destination) { _, newDest in
            ShellSession.nextGeneration()
            headerAction = nil
            MomentraNativeTabBarAppearance.configure(accent: accent)
            if context == .group {
                syncGroupRoot(for: newDest)
            }
        }
        .accessibilityIdentifier("bottom.nav")
        .momentraTheme(themeId)
        .background {
            UnifiedObsidian.canvas.ignoresSafeArea()
        }
        .onAppear {
            if !didApplyInitialContext {
                context = initialContext
                didApplyInitialContext = true
            }
            let name = identity?.displayName ?? ""
            let email = identity?.email ?? ""
            if groupSession.name != name { groupSession.name = name }
            if groupSession.email != email { groupSession.email = email }
            if context == .group {
                syncGroupRoot(for: destination)
            }
        }
    }

    private var header: some View {
        GeometryReader { geo in
            let trailing: CGFloat = (context == .personal || context == .group) ? (context == .group ? 144 : 96) : 0
            let logoWidth = min(160, max(96, geo.size.width - trailing - 8))
            ZStack {
            Image("MomentraLogo")
                .renderingMode(.original)
                .resizable()
                .scaledToFit()
                .frame(width: logoWidth, height: 48)
                .accessibilityLabel("Momentra")

            if context == .personal || context == .group {
                HStack(spacing: 0) {
                    Spacer()
                    if context == .group {
                        Button {
                            headerAction = nil
                            headerInvite = true
                        } label: {
                            Image("ic_cat_navigation_qr")
                                .renderingMode(.template)
                                .resizable()
                                .scaledToFit()
                                .frame(width: 24, height: 24)
                                .foregroundStyle(MomentraTokens.group)
                                .frame(width: 48, height: 48)
                        }
                        .accessibilityLabel("Join or invite")
                    }
                    Button {
                        headerAction = nil
                        headerAdd = true
                    } label: {
                        Image("ic_cat_navigation_add")
                            .renderingMode(.template)
                            .resizable()
                            .scaledToFit()
                            .frame(width: 24, height: 24)
                            .foregroundStyle(context == .group ? MomentraTokens.group : Color(hex: 0x76D9FA))
                            .frame(width: 48, height: 48)
                    }
                    .accessibilityLabel("Create a Moment")
                    Button {
                        onOpenSettings()
                    } label: {
                        Image("ic_cat_navigation_profile")
                            .renderingMode(.template)
                            .resizable()
                            .scaledToFit()
                            .frame(width: 24, height: 24)
                            .foregroundStyle(MomentraTokens.text)
                            .frame(width: 48, height: 48)
                    }
                    .accessibilityLabel("Profile")
                }
            }
            }
        }
        .frame(height: 48)
        .padding(.horizontal, 12)
        .padding(.top, 8)
    }

    private func tabPage(for dest: ShellDestination) -> some View {
        VStack(spacing: 0) {
            VStack(spacing: 0) {
                header
                ContextSwitcher(selected: $context)
                    .padding(.horizontal, 16)
                    .padding(.bottom, 8)
                    .onChange(of: context) { _, _ in
                        ShellSession.nextGeneration()
                        destination = .pulse
                        headerAction = nil
                        headerAdd = false
                        headerInvite = false
                        MomentraNativeTabBarAppearance.configure(accent: accent)
                    }
            }
            .background {
                UnifiedObsidian.topBar.ignoresSafeArea(edges: .top)
            }
            ZStack {
                if context == .personal {
                    PersonalContentCanvas()
                } else {
                    UnifiedContentCanvas()
                }
                content(for: dest)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .padding(.horizontal, 16)
            }
        }
        .background(Color.clear)
    }

    @ViewBuilder
    private func groupTab(for dest: ShellDestination) -> some View {
        if destination == dest {
            GlobalV11Host(
                initialId: groupRootId(for: dest),
                preview: false,
                onContextSwitch: { next in
                    context = AppContextKind(rawValue: next) ?? .group
                    destination = .pulse
                    headerAction = nil
                    headerAdd = false
                    ShellSession.nextGeneration()
                    MomentraNativeTabBarAppearance.configure(accent: accent)
                    if context == .group {
                        syncGroupRoot(for: .pulse)
                    }
                },
                settingsName: identity?.displayName ?? "",
                settingsEmail: identity?.email ?? "",
                hidesGroupBottomNav: true,
                sharedSession: groupSession
            )
        } else {
            Color.clear
        }
    }

    private func groupRootId(for dest: ShellDestination) -> String {
        if let template = groupSession.createdTemplate, !template.isEmpty {
            return "\(template)-\(dest.rawValue)"
        }
        return dest == .pulse ? "noGroups" : "noGroups-\(dest.rawValue)"
    }

    private func syncGroupRoot(for dest: ShellDestination) {
        let root = groupRootId(for: dest)
        if groupSession.screenId != root {
            groupSession.history.removeAll()
            groupSession.screenId = root
            groupSession.toast = nil
            groupSession.sheetTitle = nil
        }
    }

    @ViewBuilder
    private func content(for dest: ShellDestination) -> some View {
        if let headerAction {
            UnavailablePanel(
                title: headerAction == "Profile" ? "Global settings" : headerAction,
                message: headerAction == "Profile"
                    ? "Profile opens global settings (full Global States surface is NR03). Signed in as \(identity?.email ?? identity?.userId ?? "unknown")."
                    : headerAction == "New"
                        ? "Global Quick Add entry. Context-specific Quick Adds ship with Personal/Group/Business surfaces."
                        : "This action is registered incomplete for NR01. No simulated content. No QR, 360, Refer, or Circle on Personal.",
                accent: accent,
                footer: {
                    VStack(spacing: 8) {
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
        } else if context == .personal {
            PersonalHost(
                destination: dest,
                hideBalances: hideBalances,
                previewFixture: PersonalPulseFixturePreview.resolved != .live,
                fixtureMode: PersonalPulseFixturePreview.resolved,
                openAddFromHeader: headerAdd,
                onHeaderAddConsumed: { headerAdd = false },
                repo: personalRepo
            )
        } else if context == .group {
            GroupHost(
                destination: dest,
                hideBalances: hideBalances,
                openAddFromHeader: headerAdd,
                onHeaderAddConsumed: { headerAdd = false },
                openInviteFromHeader: headerInvite,
                onHeaderInviteConsumed: { headerInvite = false },
                repo: groupRepo
            )
        } else {
            UnavailablePanel(
                title: "\(dest.rawValue) — unavailable",
                message: "This context is not the Personal production surface.",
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
                        .font(.jakarta(13, weight: active ? .semibold : .medium))
                        .foregroundStyle(active ? MomentraTokens.inkOnAccent : UnifiedObsidian.textSecondary)
                        .frame(maxWidth: .infinity)
                        .frame(height: 40)
                        .background(active ? fill : Color.clear)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                }
                .accessibilityLabel("Context \(ctx.rawValue)")
            }
        }
        .padding(4)
        .background(UnifiedObsidian.contextSwitcher)
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }
}

/// Native UITabBar. Shared Unified Obsidian charcoal across Personal, Group and Business.
private struct MomentraNativeTabBarChrome: ViewModifier {
    @ViewBuilder
    func body(content: Content) -> some View {
        content
            .toolbarBackground(UnifiedObsidian.bottomNav, for: .tabBar)
            .toolbarBackground(.visible, for: .tabBar)
    }
}

private enum MomentraNativeTabBarAppearance {
    static func configure(accent: Color) {
        let appearance = UITabBarAppearance()
        let selected = UIColor(accent)
        let unselected = UIColor(UnifiedObsidian.textSecondary)

        appearance.configureWithOpaqueBackground()
        appearance.backgroundColor = UIColor(UnifiedObsidian.bottomNav)
        appearance.shadowColor = UIColor(UnifiedObsidian.border)
        UITabBar.appearance().isTranslucent = false

        applyItemColors(appearance.stackedLayoutAppearance, selected: selected, unselected: unselected)
        applyItemColors(appearance.inlineLayoutAppearance, selected: selected, unselected: unselected)
        applyItemColors(appearance.compactInlineLayoutAppearance, selected: selected, unselected: unselected)

        let proxy = UITabBar.appearance()
        proxy.tintColor = selected
        proxy.unselectedItemTintColor = unselected
        proxy.standardAppearance = appearance
        proxy.scrollEdgeAppearance = appearance

        for bar in visibleTabBars() {
            bar.tintColor = selected
            bar.unselectedItemTintColor = unselected
            bar.standardAppearance = appearance
            bar.scrollEdgeAppearance = appearance
        }
    }

    private static func applyItemColors(
        _ item: UITabBarItemAppearance,
        selected: UIColor,
        unselected: UIColor
    ) {
        item.normal.iconColor = unselected
        item.normal.titleTextAttributes = [.foregroundColor: unselected]
        item.selected.iconColor = selected
        item.selected.titleTextAttributes = [.foregroundColor: selected]
    }

    private static func visibleTabBars() -> [UITabBar] {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .flatMap { tabBars(in: $0) }
    }

    private static func tabBars(in view: UIView) -> [UITabBar] {
        var bars: [UITabBar] = []
        if let bar = view as? UITabBar { bars.append(bar) }
        for child in view.subviews {
            bars.append(contentsOf: tabBars(in: child))
        }
        return bars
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
        .background {
            AmbientDefaultCardBackground(appearance: AmbientDarkC.ofAccent(accent), radius: 20)
        }
    }
}
