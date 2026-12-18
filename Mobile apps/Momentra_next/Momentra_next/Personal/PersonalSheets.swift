import SwiftUI

struct ExpenseDraft {
    var description = ""
    var amount = ""
    var categoryCode = ""
    var categoryLabel = ""
    var subcategoryCode = ""
    var subcategoryLabel = ""
    var accountId = ""
    var accountLabel = ""
    var date = Date()
    var currency = "INR"
    var notes = ""
    var moreOpen = false
    var momentLink = "None"
}

struct GenericDraft {
    var type: String
    var description = ""
    var amount = ""
    var accountId = ""
    var accountLabel = ""
    var toAccountId = ""
    var toAccountLabel = ""
    var duration = "45"
    var mood = ""
    var notes = ""
    var extra = ""
    var bedtime = "22:30"
    var wake = "06:30"
    var quality = "Okay"
    var categoryLabel = ""
    var subcategoryLabel = ""
    var kind = ""
    var intensity = "Moderate"
    var moreOpen = false
    var momentLink = "None"
    var date = Date()
    var currency = "INR"
}

func genericDraftFor(_ type: String) -> GenericDraft {
    switch type {
    case "New goal":
        // Default to Amount so optional currency target persists without requiring the nested picker.
        return GenericDraft(type: type, duration: "", intensity: "Amount")
    case "Challenge":
        return GenericDraft(type: type, duration: "", intensity: "Sessions")
    case "Workout", "Recovery", "Meditation":
        return GenericDraft(type: type, duration: "45", intensity: "Moderate")
    default:
        return GenericDraft(type: type)
    }
}

enum NestedPicker { case none, category, subcategory, account, toAccount, kind, targetUnit, newCategory, newSubcategory }

struct PersonalExpenseSheet: View {
    @Binding var draft: ExpenseDraft
    let categories: [PersonalCategory]
    let accounts: [PersonalAccount]
    var htmlVisual: Bool
    var saving: Bool
    var error: String?
    var successId: String?
    var hideBalances: Bool = false
    @Binding var nested: NestedPicker
    var onSubmit: () -> Void
    var onClose: () -> Void
    var onMode: (String) -> Void = { _ in }
    var onAddAccount: () -> Void = {}
    var onCreateCategory: (String) -> Void = { _ in }
    var onCreateSubcategory: (String, String) -> Void = { _, _ in }

    private var selectedAccount: PersonalAccount? {
        accounts.first(where: { $0.id == draft.accountId }) ?? accounts.first(where: { $0.name == draft.accountLabel })
    }
    private var accountValue: String {
        if !draft.accountLabel.isEmpty && draft.accountLabel != "Choose" { return draft.accountLabel }
        return accountSelectorLabel(selectedAccount, hideBalances: hideBalances)
    }

    var body: some View {
        PersonalSheet(title: "Money", scene: "money", onClose: onClose, footer: {
            MomentraPrimaryButton(
                title: saving ? "Saving…" : (successId != nil ? "Saved" : "Save Expense"),
                accent: MomentraTokens.personal,
                enabled: !saving && successId == nil,
                action: onSubmit
            )
        }) {
            PersonalModeGrid(modes: qaFamilyModes("Expense"), selected: "Expense", columns: 4, onMode: onMode)
            PersonalField(label: "What did you buy? (optional)", value: $draft.description, placeholder: "Add a short description")
            PersonalField(label: "Amount · \(draft.currency)", value: $draft.amount)
            PersonalAmountChips(amount: draft.amount) { draft.amount = $0 }
            PersonalSelector(label: "Account", value: accountValue, icon: accountIconName(selectedAccount)) { nested = .account }
            PersonalAddAccountLink(action: onAddAccount)
            PersonalSelector(label: "Category", value: draft.categoryLabel, icon: semanticIconName(draft.categoryLabel)) { nested = .category }
            PersonalSelector(label: "Subcategory", value: draft.subcategoryLabel, icon: semanticIconName(draft.subcategoryLabel)) { nested = .subcategory }
            PersonalCard {
                Text("Compact impact").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal)
                Text(draft.amount.isEmpty ? "Enter an amount to estimate impact." : "This expense of \(draft.currency) \(draft.amount) will post only after the API confirms it.")
                    .foregroundStyle(MomentraTokens.text)
            }
            PersonalMuted(text: "When")
            PersonalChipRow(labels: ["Today", "Yesterday", "Custom"], selected: Calendar.current.isDateInToday(draft.date) ? "Today" : (Calendar.current.isDateInYesterday(draft.date) ? "Yesterday" : "Custom")) { chip in
                if chip == "Today" { draft.date = Date() }
                if chip == "Yesterday" { draft.date = Calendar.current.date(byAdding: .day, value: -1, to: Date()) ?? Date() }
            }
            PersonalDateValueRow(label: "Date", date: $draft.date)
            Button(draft.moreOpen ? "More details ▾" : "More details ▸") { draft.moreOpen.toggle() }.foregroundStyle(MomentraTokens.text)
            if draft.moreOpen {
                PersonalField(label: "Link to Moment", value: $draft.momentLink)
                PersonalField(label: "Notes", value: $draft.notes)
            }
            if let error { Text(error).font(.jakarta(12)).foregroundStyle(MomentraTokens.text) }
            if let successId { Text("Saved · \(successId)").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal) }
            if htmlVisual { EmptyView() }
        }
        if nested == .category {
            picker("Choose category", categories.map(\.label), draft.categoryLabel) { label in
                if let cat = categories.first(where: { $0.label == label }) {
                    draft.categoryCode = cat.code; draft.categoryLabel = cat.label; draft.subcategoryCode = ""; draft.subcategoryLabel = ""
                }
                nested = .none
            }
        }
        if nested == .subcategory {
            let subs = categories.first(where: { $0.code == draft.categoryCode })?.subcategories ?? []
            picker("Choose subcategory", subs.map(\.label), draft.subcategoryLabel) { label in
                if let sub = subs.first(where: { $0.label == label }) {
                    draft.subcategoryCode = sub.code; draft.subcategoryLabel = sub.label
                }
                nested = .none
            }
        }
        if nested == .account {
            PersonalPickerSheet(
                title: "Choose account",
                items: accounts.isEmpty ? ["No eligible account"] : accounts.map { accountSelectorLabel($0, hideBalances: hideBalances) },
                current: accountValue,
                onChoose: { label in
                    let acc = accounts.first(where: { accountSelectorLabel($0, hideBalances: hideBalances) == label || $0.name == label })
                    draft.accountId = acc?.id ?? ""
                    draft.accountLabel = accountSelectorLabel(acc, hideBalances: hideBalances).isEmpty ? label : accountSelectorLabel(acc, hideBalances: hideBalances)
                    if let currency = acc?.currency { draft.currency = currency }
                    nested = .none
                },
                onClose: { nested = .none },
                createLabel: "+ Add account",
                onCreate: { nested = .none; onAddAccount() }
            )
        }
    }

    private func picker(_ title: String, _ items: [String], _ current: String, onChoose: @escaping (String) -> Void) -> some View {
        PersonalPickerSheet(title: title, items: items, current: current, onChoose: onChoose, onClose: { nested = .none })
    }
}

struct PersonalPickerSheet: View {
    let title: String
    let items: [String]
    let current: String
    var onChoose: (String) -> Void
    var onClose: () -> Void
    var createLabel: String? = nil
    var onCreate: (() -> Void)? = nil
    @State private var q = ""
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        PersonalSheet(title: title, scene: "sun", onClose: onClose) {
            PersonalField(label: "Search", value: $q, placeholder: "Search")
            let shown = items.filter { q.isEmpty || $0.localizedCaseInsensitiveContains(q) }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
                ForEach(shown, id: \.self) { item in
                    let on = item == current || current.hasPrefix("\(item) ·") || item.hasPrefix(current)
                    Button { onChoose(item) } label: {
                        VStack(spacing: 6) {
                            PersonalCatalogueIcon(name: semanticIconName(item), size: 22)
                            Text(item).font(.jakarta(11)).foregroundStyle(MomentraTokens.text).multilineTextAlignment(.center)
                        }
                        .frame(maxWidth: .infinity, minHeight: 74)
                        .background(on ? MomentraTokens.qaChoiceOn : MomentraTokens.qaChoice)
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(on ? MomentraTokens.personal : MomentraTokens.border, lineWidth: on ? 2 : 1))
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }.buttonStyle(.plain)
                }
            }
            if let createLabel, let onCreate {
                PersonalAddAccountLink(label: createLabel, action: onCreate)
            }
        }
        .transition(reduce ? .opacity : .move(edge: .bottom).combined(with: .opacity))
        .animation(reduce ? nil : .easeOut(duration: 0.2), value: title)
    }
}

struct PersonalGenericQaSheet: View {
    @Binding var draft: GenericDraft
    let categories: [PersonalCategory]
    let accounts: [PersonalAccount]
    var saving: Bool
    var error: String?
    var successId: String?
    var gatedReason: String?
    var hideBalances: Bool = false
    @Binding var nested: NestedPicker
    var onSubmit: () -> Void
    var onClose: () -> Void
    var onMode: (String) -> Void = { _ in }
    var onAddAccount: () -> Void = {}
    var onCreateCategory: (String) -> Void = { _ in }
    var onCreateSubcategory: (String, String) -> Void = { _, _ in }

    private var financial: Bool {
        ["Income", "Transfer", "Save money", "Pay bill", "Refund", "Investment", "Adjust balance", "Gift"].contains(draft.type)
    }
    private var fitness: Bool {
        ["Workout", "Recovery", "Sleep", "Learning", "Meditation"].contains(draft.type)
    }
    private var selectedAccount: PersonalAccount? {
        accounts.first(where: { $0.id == draft.accountId }) ?? accounts.first(where: { $0.name == draft.accountLabel })
    }
    private var toAccount: PersonalAccount? {
        accounts.first(where: { $0.id == draft.toAccountId }) ?? accounts.first(where: { $0.name == draft.toAccountLabel })
    }

    var body: some View {
        PersonalSheet(title: qaFamilyTitle(draft.type), scene: qaFamilyScene(draft.type), onClose: onClose, footer: {
            MomentraPrimaryButton(
                title: saving ? "Saving…" : (successId != nil ? "Saved" : "Save \(draft.type)"),
                accent: MomentraTokens.personal,
                enabled: !saving && successId == nil,
                action: onSubmit
            )
        }) {
            PersonalModeGrid(modes: qaFamilyModes(draft.type), selected: draft.type, columns: qaModeColumns(draft.type), onMode: onMode)
            PersonalField(label: qaPrompt(draft.type), value: $draft.description)
            if financial {
                PersonalField(label: "Amount · \(selectedAccount?.currency ?? "INR")", value: $draft.amount)
                PersonalAmountChips(amount: draft.amount) { draft.amount = $0 }
                PersonalSelector(label: draft.type == "Income" ? "Received into" : "Account", value: draft.accountLabel.isEmpty ? accountSelectorLabel(selectedAccount, hideBalances: hideBalances) : draft.accountLabel, icon: accountIconName(selectedAccount)) { nested = .account }
                PersonalAddAccountLink(action: onAddAccount)
                if draft.type == "Transfer" {
                    PersonalSelector(label: "To account", value: draft.toAccountLabel.isEmpty ? accountSelectorLabel(toAccount, hideBalances: hideBalances) : draft.toAccountLabel, icon: accountIconName(toAccount)) { nested = .toAccount }
                    PersonalAddAccountLink(label: "+ Add destination", action: onAddAccount)
                }
                if ["Pay bill", "Gift"].contains(draft.type) {
                    PersonalSelector(label: "Category", value: draft.categoryLabel, icon: semanticIconName(draft.categoryLabel)) { nested = .category }
                    PersonalSelector(label: "Subcategory", value: draft.subcategoryLabel, icon: semanticIconName(draft.subcategoryLabel)) { nested = .subcategory }
                }
                if draft.type == "Save money" {
                    PersonalSelector(label: "Saving towards", value: draft.extra.isEmpty ? "Choose" : draft.extra, icon: "ic_cat_semantic_pig") {}
                }
            }
            if draft.type == "Sleep" {
                PersonalField(label: "Bedtime", value: $draft.bedtime)
                PersonalField(label: "Wake time", value: $draft.wake)
                PersonalSelector(label: "Quality", value: draft.quality, icon: "ic_cat_semantic_moon") { nested = .kind }
            } else if fitness {
                PersonalSelector(label: "Activity type", value: draft.kind.isEmpty ? "Choose" : draft.kind, icon: semanticIconName(draft.kind)) { nested = .kind }
                PersonalField(label: "Duration (minutes)", value: $draft.duration)
                if draft.type == "Workout" {
                    PersonalChipRow(labels: ["Light", "Moderate", "Intense"], selected: draft.intensity) { draft.intensity = $0 }
                }
            }
            if draft.type == "Mood" {
                HStack {
                    ForEach(Array(moods.enumerated()), id: \.offset) { i, mood in
                        let on = draft.mood == mood || (draft.mood.isEmpty && mood == "Calm")
                        Button { draft.mood = mood } label: {
                            VStack(spacing: 6) {
                                MoodSmiley(mood: mood, colors: moodColors[i % moodColors.count], selected: on)
                                Text(mood).font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
                            }
                        }.buttonStyle(.plain)
                    }
                }
            }
            if ["Experience", "Memory", "Connection", "Learning", "Milestone", "Reflection", "Habit", "Plan", "Challenge", "Important date"].contains(draft.type) {
                PersonalSelector(label: "Category", value: draft.categoryLabel, icon: semanticIconName(draft.categoryLabel)) { nested = .category }
            }
            if draft.type == "Habit" {
                PersonalSelector(label: "Frequency", value: draft.extra.isEmpty ? "Daily" : draft.extra) {}
                PersonalSelector(label: "Completion", value: draft.kind.isEmpty ? "Completed" : draft.kind) {}
            }
            if ["Plan", "Important date", "Challenge", "New goal"].contains(draft.type) {
                PersonalField(label: "Time (optional)", value: $draft.extra)
                let targetLabel = draft.type == "New goal" && draft.intensity.caseInsensitiveCompare("Amount") == .orderedSame
                    ? "Target amount (optional)"
                    : "Target / duration (optional)"
                PersonalField(label: targetLabel, value: $draft.duration)
            }
            if draft.type == "Important date" { PersonalSelector(label: "Repeat", value: draft.kind.isEmpty ? "Every year" : draft.kind) {} }
            if draft.type == "Plan" { PersonalSelector(label: "Reminder", value: draft.kind.isEmpty ? "None" : draft.kind) {} }
            if ["New goal", "Challenge"].contains(draft.type) {
                PersonalSelector(label: "Target unit", value: draft.intensity.isEmpty ? "Sessions" : draft.intensity) { nested = .targetUnit }
                if draft.type == "New goal" && draft.intensity.caseInsensitiveCompare("Amount") == .orderedSame {
                    PersonalChipRow(labels: ["INR", "USD", "JPY"], selected: draft.currency) { draft.currency = $0 }
                }
            }
            if draft.type == "Memory" { PersonalMuted(text: "Photo stays local until a media command is mounted.") }
            if !financial && !fitness && draft.type != "Mood" && draft.type != "Reflection" {
                PersonalField(label: "Details", value: $draft.notes, placeholder: "Optional details")
            }
            PersonalChipRow(labels: ["Today", "Yesterday", "Custom"], selected: Calendar.current.isDateInToday(draft.date) ? "Today" : (Calendar.current.isDateInYesterday(draft.date) ? "Yesterday" : "Custom")) { chip in
                if chip == "Today" { draft.date = Date() }
                if chip == "Yesterday" { draft.date = Calendar.current.date(byAdding: .day, value: -1, to: Date()) ?? Date() }
            }
            PersonalDateValueRow(label: "Date", date: $draft.date)
            Button(draft.moreOpen ? "More details ▾" : "More details ▸") { draft.moreOpen.toggle() }.foregroundStyle(MomentraTokens.text)
            if draft.moreOpen {
                PersonalField(label: "Link to Moment", value: $draft.momentLink)
                PersonalField(label: "Notes", value: $draft.notes)
            }
            if let gatedReason { Text(gatedReason).font(.jakarta(12)).foregroundStyle(MomentraTokens.personal) }
            if let error { Text(error).font(.jakarta(12)).foregroundStyle(MomentraTokens.text) }
            if let successId { Text("Saved · \(successId)").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal) }
        }
        if nested == .account {
            PersonalPickerSheet(
                title: "Choose account",
                items: accounts.isEmpty ? ["No eligible account"] : accounts.map { accountSelectorLabel($0, hideBalances: hideBalances) },
                current: draft.accountLabel,
                onChoose: { name in
                    let acc = accounts.first(where: { accountSelectorLabel($0, hideBalances: hideBalances) == name || $0.name == name })
                    draft.accountId = acc?.id ?? ""
                    draft.accountLabel = accountSelectorLabel(acc, hideBalances: hideBalances).isEmpty ? name : accountSelectorLabel(acc, hideBalances: hideBalances)
                    nested = .none
                },
                onClose: { nested = .none },
                createLabel: "+ Add account",
                onCreate: { nested = .none; onAddAccount() }
            )
        }
        if nested == .toAccount {
            PersonalPickerSheet(
                title: "Choose account",
                items: accounts.isEmpty ? ["No eligible account"] : accounts.map { accountSelectorLabel($0, hideBalances: hideBalances) },
                current: draft.toAccountLabel,
                onChoose: { name in
                    let acc = accounts.first(where: { accountSelectorLabel($0, hideBalances: hideBalances) == name || $0.name == name })
                    draft.toAccountId = acc?.id ?? ""
                    draft.toAccountLabel = accountSelectorLabel(acc, hideBalances: hideBalances).isEmpty ? name : accountSelectorLabel(acc, hideBalances: hideBalances)
                    nested = .none
                },
                onClose: { nested = .none },
                createLabel: "+ Add destination",
                onCreate: { nested = .none; onAddAccount() }
            )
        }
        if nested == .category {
            PersonalPickerSheet(title: "Choose category", items: categories.map(\.label), current: draft.categoryLabel, onChoose: { label in
                if let cat = categories.first(where: { $0.label == label }) {
                    draft.categoryLabel = cat.label
                    draft.subcategoryLabel = ""
                }
                nested = .none
            }, onClose: { nested = .none }, createLabel: "+ Add category", onCreate: { nested = .newCategory })
        }
        if nested == .subcategory {
            let subs = categories.first(where: { $0.label == draft.categoryLabel })?.subcategories.map(\.label) ?? []
            PersonalPickerSheet(title: "Choose subcategory", items: subs, current: draft.subcategoryLabel, onChoose: { draft.subcategoryLabel = $0; nested = .none }, onClose: { nested = .none }, createLabel: "+ Add subcategory", onCreate: { nested = .newSubcategory })
        }
        if nested == .newCategory {
            PersonalNewCategorySheet(onCommit: { name in
                onCreateCategory(name)
                nested = .none
            }, onClose: { nested = .none })
        }
        if nested == .newSubcategory {
            PersonalNewSubcategorySheet(onCommit: { name in
                onCreateSubcategory(draft.categoryLabel, name)
                nested = .none
            }, onClose: { nested = .none })
        }
        if nested == .kind {
            let kinds = draft.type == "Workout" ? ["Strength", "Walking", "Running", "Cycling", "Yoga", "Other"] : (draft.type == "Learning" ? ["Reading", "Course", "Practice"] : (draft.type == "Sleep" ? ["Good", "Okay", "Poor", "Great"] : ["Rest", "Meditation", "Stretching"]))
            PersonalPickerSheet(title: draft.type == "Sleep" ? "Choose quality" : "Choose activity", items: kinds, current: draft.type == "Sleep" ? draft.quality : draft.kind, onChoose: {
                if draft.type == "Sleep" { draft.quality = $0 } else { draft.kind = $0 }
                nested = .none
            }, onClose: { nested = .none })
        }
        if nested == .targetUnit {
            PersonalPickerSheet(title: "Target unit", items: ["Sessions", "Amount", "Percent"], current: draft.intensity.isEmpty ? "Sessions" : draft.intensity, onChoose: {
                draft.intensity = $0
                nested = .none
            }, onClose: { nested = .none })
        }
    }

    private func qaPrompt(_ type: String) -> String {
        switch type {
        case "Income": return "Income source"
        case "Transfer": return "Transfer note (optional)"
        case "Workout": return "Workout name (optional)"
        case "Mood": return "A note about your mood (optional)"
        case "Sleep": return "Sleep note (optional)"
        case "Habit": return "Which habit?"
        case "Plan": return "What are you planning?"
        case "Experience": return "What did you experience?"
        case "Memory": return "Give your memory a name"
        case "Connection": return "Who did you spend time with?"
        case "Learning": return "What did you learn?"
        case "Milestone": return "What did you achieve?"
        case "Reflection": return "What is on your mind?"
        default: return "Give it a name"
        }
    }
}

struct PersonalAddAccountSheet: View {
    @Binding var name: String
    @Binding var type: String
    @Binding var currency: String
    var saving: Bool
    var error: String?
    var successId: String?
    var onSubmit: () -> Void
    var onClose: () -> Void
    var body: some View {
        PersonalSheet(title: "A place for your money", scene: "money", onClose: onClose, footer: {
            MomentraPrimaryButton(title: saving ? "Saving…" : "Add account", accent: MomentraTokens.personal, action: onSubmit)
        }) {
            PersonalMuted(text: "Types include Bank, Cash, Credit card, Wallet, Investment, Loan, Savings, Other.")
            PersonalChipRow(labels: ["BANK", "CASH", "CARD", "WALLET", "INVESTMENT", "LOAN", "OTHER"], selected: type) { type = $0 }
            PersonalField(label: "Name", value: $name)
            PersonalChipRow(labels: ["INR", "USD", "JPY"], selected: currency) { currency = $0 }
            PersonalMuted(text: "Opening balance is captured on the sheet. Live create schema currently persists type, name and currency.")
            if let error { Text(error).font(.jakarta(12)).foregroundStyle(MomentraTokens.text) }
            if let successId { Text("Saved · \(successId)").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal) }
        }
    }
}

struct PersonalWishlistSheet: View {
    @Binding var wish: String
    @Binding var cost: String
    @Binding var saved: String
    @Binding var months: String
    @Binding var target: String
    var onSave: () -> Void
    var onClose: () -> Void
    var onMode: (String) -> Void = { _ in }
    var body: some View {
        PersonalSheet(title: "Make a plan", scene: "travel", onClose: onClose, footer: {
            MomentraPrimaryButton(title: "Save wishlist", accent: MomentraTokens.personal, action: onSave)
        }) {
            PersonalModeGrid(modes: qaFamilyModes("Wishlist"), selected: "Wishlist", columns: 3, onMode: onMode)
            PersonalField(label: "What would you love to do?", value: $wish)
            PersonalField(label: "Estimated cost", value: $cost)
            PersonalField(label: "Already saved", value: $saved)
            PersonalField(label: "Months to target", value: $months)
            PersonalDateRow(label: "Target date", value: $target)
            PersonalMuted(text: "Wishlist has no verified Personal command. The wish stays on this device until a route is approved.")
        }
    }
}

private let moods = ["Happy", "Calm", "Focused", "Neutral", "Low"]
private let moodColors: [Color] = [Color(hex: 0xFFA9DCF4), Color(hex: 0xFFA8E6C7), Color(hex: 0xFFA9DCF4), Color(hex: 0xFFD5C5F5), Color(hex: 0xFFF4D8AC)]

struct PersonalNewCategorySheet: View {
    var onCommit: (String) -> Void
    var onClose: () -> Void
    @State private var name = ""
    var body: some View {
        PersonalSheet(title: "New category", scene: "money", onClose: onClose, footer: {
            MomentraPrimaryButton(title: "Create", accent: MomentraTokens.personal, action: { if !name.trimmingCharacters(in: .whitespaces).isEmpty { onCommit(name.trimmingCharacters(in: .whitespaces)) } })
        }) {
            PersonalMuted(text: "This category is added for you only, on this account.")
            PersonalField(label: "Name", value: $name, placeholder: "e.g. Household")
        }
    }
}

struct PersonalNewSubcategorySheet: View {
    var onCommit: (String) -> Void
    var onClose: () -> Void
    @State private var name = ""
    var body: some View {
        PersonalSheet(title: "New subcategory", scene: "money", onClose: onClose, footer: {
            MomentraPrimaryButton(title: "Create", accent: MomentraTokens.personal, action: { if !name.trimmingCharacters(in: .whitespaces).isEmpty { onCommit(name.trimmingCharacters(in: .whitespaces)) } })
        }) {
            PersonalMuted(text: "This subcategory is added for you only, on this account.")
            PersonalField(label: "Name", value: $name, placeholder: "e.g. Groceries")
        }
    }
}

struct MoodSmiley: View {
    let mood: String
    let colors: Color
    let selected: Bool
    var body: some View {
        ZStack {
            Circle()
                .fill(selected ? colors : Color(hex: 0x223346))
                .frame(width: 56, height: 56)
            Circle()
                .stroke(selected ? MomentraTokens.personal : MomentraTokens.border, lineWidth: selected ? 2 : 1)
                .frame(width: 56, height: 56)
            // Eyes
            Circle().fill(Color(hex: 0x142438)).frame(width: 4, height: 4).offset(x: -8, y: -4)
            Circle().fill(Color(hex: 0x142438)).frame(width: 4, height: 4).offset(x: 8, y: -4)
            // Mouth
            switch mood {
            case "Happy":
                Path { p in p.addArc(center: .zero, radius: 10, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false) }
                    .stroke(Color(hex: 0x142438), lineWidth: 2)
                    .frame(width: 20, height: 20)
                    .offset(y: 6)
            case "Calm":
                Path { p in p.addArc(center: .zero, radius: 10, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: true) }
                    .stroke(Color(hex: 0x142438), lineWidth: 2)
                    .frame(width: 20, height: 20)
                    .offset(y: 10)
            case "Focused":
                RoundedRectangle(cornerRadius: 2).frame(width: 16, height: 2)
                    .foregroundStyle(Color(hex: 0x142438))
                    .offset(y: 10)
            case "Neutral":
                Capsule().frame(width: 16, height: 2)
                    .foregroundStyle(Color(hex: 0x142438))
                    .offset(y: 10)
            case "Low":
                Path { p in p.addArc(center: .zero, radius: 10, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: false) }
                    .stroke(Color(hex: 0x142438), lineWidth: 2)
                    .frame(width: 20, height: 20)
                    .offset(y: 12)
            default: EmptyView()
            }
        }
    }
}
