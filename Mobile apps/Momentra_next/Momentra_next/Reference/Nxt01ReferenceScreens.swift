import SwiftUI

/// NXT-01F reference screens — design-system validation against approved HTML prototypes.
/// PREVIEW_FIXTURE content is deterministic layout chrome only — never production data.
enum Nxt01ReferenceId: String, CaseIterable, Identifiable {
    case splash, onboarding, contextSwitcher
    case personalPulse, groupPulse, businessPulse
    case quickAddHub, expenseQuickAdd, nestedSheet
    case activityTimeline, memory, emptyState

    var id: String { rawValue }

    var title: String {
        switch self {
        case .splash: "Splash"
        case .onboarding: "Onboarding"
        case .contextSwitcher: "Context switcher"
        case .personalPulse: "Personal Pulse"
        case .groupPulse: "Group Pulse"
        case .businessPulse: "Business Pulse"
        case .quickAddHub: "Quick Add hub"
        case .expenseQuickAdd: "Expense Quick Add"
        case .nestedSheet: "Nested category sheet"
        case .activityTimeline: "Activity timeline"
        case .memory: "Memory"
        case .emptyState: "Empty state"
        }
    }

    var prototypeSource: String {
        switch self {
        case .splash: "Global V1.4 · splash"
        case .onboarding: "Master V1.7 / Global tour"
        case .contextSwitcher: "Master V1.7 chrome"
        case .personalPulse: "Personal V4.5"
        case .groupPulse: "Group V9.0"
        case .businessPulse: "Business V6 (fail-closed)"
        case .quickAddHub: "Personal V4.5 Quick Adds"
        case .expenseQuickAdd: "Personal V4.5"
        case .nestedSheet: "Personal V4.5 nested sheet"
        case .activityTimeline: "Personal V4.5 / Master"
        case .memory: "Personal V4.5 Memory"
        case .emptyState: "Global V1.4 / Personal empty"
        }
    }
}

struct Nxt01ReferenceHost: View {
    var onClose: () -> Void
    @State private var selected: Nxt01ReferenceId?

    var body: some View {
        Group {
            if let selected {
                Nxt01ReferenceDetail(id: selected, onBack: { self.selected = nil })
            } else {
                Nxt01ReferenceIndex(
                    onSelect: { selected = $0 },
                    onClose: onClose
                )
            }
        }
        .background(MomentraTokens.canvas.ignoresSafeArea())
    }
}

private struct Nxt01ReferenceIndex: View {
    var onSelect: (Nxt01ReferenceId) -> Void
    var onClose: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("NXT-01 reference screens")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundStyle(MomentraTokens.globalPrimary)
                Spacer()
                Button("Close", action: onClose)
                    .foregroundStyle(MomentraTokens.muted)
            }
            Text("Deterministic preview fixtures only · HTML is visual authority · not production data")
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)

            ScrollView {
                LazyVStack(spacing: 8) {
                    ForEach(Nxt01ReferenceId.allCases) { item in
                        Button {
                            onSelect(item)
                        } label: {
                            PreviewCard {
                                Text(item.title)
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundStyle(MomentraTokens.text)
                                Text(item.prototypeSource)
                                    .font(.system(size: 12))
                                    .foregroundStyle(MomentraTokens.muted)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Reference \(item.title)")
                    }
                }
            }
        }
        .padding(16)
    }
}

private struct Nxt01ReferenceDetail: View {
    let id: Nxt01ReferenceId
    var onBack: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button("← References", action: onBack)
                .foregroundStyle(MomentraTokens.muted)
                .padding(.horizontal, 8)
                .padding(.top, 8)

            Group {
                switch id {
                case .splash: SplashPreview()
                case .onboarding: OnboardingPreview(onFinished: onBack)
                case .contextSwitcher: ContextSwitcherDemo()
                case .personalPulse:
                    PersonalPulseScreen()
                case .groupPulse:
                    PulsePreview(label: "Group", accent: MomentraTokens.group, note: "PREVIEW_FIXTURE · sample Moment chrome only")
                case .businessPulse:
                    PulsePreview(
                        label: "Business",
                        accent: MomentraTokens.business,
                        note: "FAIL_CLOSED · runtime inactive · preview chrome only",
                        failClosed: true
                    )
                case .quickAddHub: QuickAddHubPreview()
                case .expenseQuickAdd: ExpenseQuickAddPreview()
                case .nestedSheet: NestedSheetPreview()
                case .activityTimeline: ActivityTimelinePreview()
                case .memory: MemoryPreview()
                case .emptyState: EmptyStatePreview()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}

private struct PreviewCard<Content: View>: View {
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

private struct SplashPreview: View {
    var body: some View {
        VStack(spacing: 12) {
            Spacer()
            Text("Momentra")
                .font(.system(size: 28, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Launching…")
                .font(.system(size: 14))
                .foregroundStyle(MomentraTokens.muted)
            Capsule()
                .fill(MomentraTokens.globalPrimary)
                .frame(width: 140, height: 3)
                .padding(.top, 12)
            Spacer()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityLabel("Splash")
    }
}

private struct OnboardingPreview: View {
    var onFinished: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("What is Momentra?")
                .font(.system(size: 24, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("PREVIEW_FIXTURE · Global tour chrome — not a live onboarding session.")
                .font(.system(size: 13))
                .foregroundStyle(MomentraTokens.muted)
            PreviewCard {
                Text("Personal · Group · Business")
                    .foregroundStyle(MomentraTokens.globalPrimary)
                Text("One account across contexts. Tour pages mirror Master / Global copy.")
                    .foregroundStyle(MomentraTokens.muted)
                    .font(.system(size: 13))
            }
            Spacer()
            MomentraPrimaryButton(title: "Continue (preview)", accent: MomentraTokens.globalPrimary, action: onFinished)
        }
        .padding(16)
    }
}

private struct ContextSwitcherDemo: View {
    @State private var context: AppContextKind = .personal

    private var fill: Color {
        switch context {
        case .personal: MomentraTokens.personal
        case .group: MomentraTokens.group
        case .business: MomentraTokens.business
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Context switcher")
                .font(.system(size: 22, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Master V1.7 · Personal / Group / Business fills")
                .font(.system(size: 13))
                .foregroundStyle(MomentraTokens.muted)
            ContextSwitcher(selected: $context)
            PreviewCard {
                Text("Active: \(context.rawValue)")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(fill)
                Text("Dark ink on selected fill for contrast (prototype rule).")
                    .font(.system(size: 13))
                    .foregroundStyle(MomentraTokens.muted)
            }
            Spacer()
        }
        .padding(16)
    }
}

private struct PulsePreview: View {
    let label: String
    let accent: Color
    let note: String
    var failClosed: Bool = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("\(label) Pulse")
                    .font(.system(size: 24, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
                Text(note)
                    .font(.system(size: 12))
                    .foregroundStyle(accent)
                if failClosed {
                    PreviewCard {
                        Text("Business unavailable")
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(MomentraTokens.text)
                        Text("Business V1 runtime is inactive. Incomplete capabilities fail closed. No fictitious company or sample ledger.")
                            .font(.system(size: 13))
                            .foregroundStyle(MomentraTokens.muted)
                    }
                } else {
                    PreviewCard {
                        Text("Today · PREVIEW_FIXTURE")
                            .font(.system(size: 12))
                            .foregroundStyle(MomentraTokens.muted)
                        Text("Pulse widgets follow prototype chrome; amounts are placeholders for layout only.")
                            .font(.system(size: 14))
                            .foregroundStyle(MomentraTokens.text)
                    }
                    PreviewCard {
                        Text("Widget strip")
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(accent)
                        Text("Charts/tiles use design-system cards — not system defaults.")
                            .font(.system(size: 13))
                            .foregroundStyle(MomentraTokens.muted)
                    }
                }
            }
            .padding(16)
        }
    }
}

private struct QuickAddHubPreview: View {
    private let tiles = ["Expense", "Income", "Transfer", "Mood", "Habit", "Memory"]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Quick Add")
                .font(.system(size: 24, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Personal V4.5 · PREVIEW_FIXTURE tiles")
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                ForEach(tiles, id: \.self) { label in
                    PreviewCard {
                        Text(label)
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(MomentraTokens.personal)
                    }
                }
            }
            Spacer()
        }
        .padding(16)
    }
}

private struct ExpenseQuickAddPreview: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Log expense")
                .font(.system(size: 22, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("PREVIEW_FIXTURE · V129–V132 Personal money gated until backend integration approved")
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.globalPrimary)
            PreviewCard {
                Text("Amount")
                    .font(.system(size: 12))
                    .foregroundStyle(MomentraTokens.muted)
                Text("₹ 0.00")
                    .font(.system(size: 28, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
            }
            PreviewCard {
                Text("Category · Account")
                    .font(.system(size: 12))
                    .foregroundStyle(MomentraTokens.muted)
                Text("Tap to open nested selectors (preview)")
                    .foregroundStyle(MomentraTokens.text)
            }
            MomentraPrimaryButton(title: "Save (preview only)", accent: MomentraTokens.personal) {}
            MomentraSecondaryButton(title: "Cancel") {}
            Spacer()
        }
        .padding(16)
    }
}

private struct NestedSheetPreview: View {
    @State private var open = true
    @State private var nested = false

    var body: some View {
        VStack {
            MomentraPrimaryButton(title: "Open category sheet", accent: MomentraTokens.personal) {
                open = true
                nested = false
            }
            .padding(16)
            Spacer()
        }
        .sheet(isPresented: $open) {
            NavigationStack {
                List {
                    ForEach(["Food", "Travel", "Home"], id: \.self) { c in
                        Button {
                            nested = true
                        } label: {
                            VStack(alignment: .leading) {
                                Text(c).foregroundStyle(MomentraTokens.text)
                                Text("Open subcategory →")
                                    .font(.caption)
                                    .foregroundStyle(MomentraTokens.muted)
                            }
                        }
                    }
                }
                .scrollContentBackground(.hidden)
                .background(MomentraTokens.sheet)
                .navigationTitle("Select category")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close") { open = false }
                    }
                }
                .sheet(isPresented: $nested) {
                    NavigationStack {
                        List(["Groceries", "Dining out", "Coffee"], id: \.self) { item in
                            Text(item).foregroundStyle(MomentraTokens.text)
                        }
                        .scrollContentBackground(.hidden)
                        .background(MomentraTokens.sheet)
                        .navigationTitle("Subcategory")
                        .navigationBarTitleDisplayMode(.inline)
                        .toolbar {
                            ToolbarItem(placement: .cancellationAction) {
                                Button("Close") { nested = false }
                            }
                        }
                    }
                    .presentationDetents([.medium, .large])
                    .presentationDragIndicator(.visible)
                }
            }
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
    }
}

private struct ActivityTimelinePreview: View {
    private let rows = [
        "PREVIEW · Expense logged",
        "PREVIEW · Mood captured",
        "PREVIEW · Memory added",
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Activity")
                .font(.system(size: 24, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Timeline chrome · not live projection")
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.muted)
            ForEach(rows, id: \.self) { line in
                PreviewCard {
                    Text(line)
                        .font(.system(size: 14))
                        .foregroundStyle(MomentraTokens.text)
                }
            }
            Spacer()
        }
        .padding(16)
    }
}

private struct MemoryPreview: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Memory")
                .font(.system(size: 24, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            PreviewCard {
                Text("This month · PREVIEW_FIXTURE")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(MomentraTokens.personal)
                Text("Memory cards follow Personal V4.5 — no fabricated journal entries from API.")
                    .font(.system(size: 13))
                    .foregroundStyle(MomentraTokens.muted)
            }
            Spacer()
        }
        .padding(16)
    }
}

private struct EmptyStatePreview: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Nothing here yet")
                .font(.system(size: 22, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Capture a first record when you're ready. Empty stays empty — no fabricated catalogue.")
                .font(.system(size: 14))
                .foregroundStyle(MomentraTokens.muted)
            MomentraPrimaryButton(title: "Add expense", accent: MomentraTokens.personal) {}
            Spacer()
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(MomentraTokens.card)
        .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.panel))
        .padding(16)
    }
}

struct MomentraPrimaryButton: View {
    let title: String
    var accent: Color = MomentraTokens.personal
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(MomentraTokens.inkOnAccent)
                .frame(maxWidth: .infinity)
                .frame(height: 48)
                .background(accent)
                .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}

struct MomentraTertiaryButton: View {
    let title: String
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(MomentraTokens.muted)
                .frame(maxWidth: .infinity)
                .frame(height: 48)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}

struct MomentraSecondaryButton: View {
    let title: String
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
                .frame(maxWidth: .infinity)
                .frame(height: 48)
                .background(MomentraTokens.sheet)
                .overlay(
                    RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous)
                        .stroke(MomentraTokens.border, lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}
