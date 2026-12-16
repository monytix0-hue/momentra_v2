import SwiftUI

enum PersonalQAIcons {
    static func catalogue(_ action: String) -> String {
        switch action {
        case "Expense": return "ic_cat_quick_add_expense"
        case "Income": return "ic_cat_quick_add_income"
        case "Transfer": return "ic_cat_quick_add_transfer"
        case "Save money": return "ic_cat_quick_add_save_money"
        case "Pay bill": return "ic_cat_quick_add_pay_bill"
        case "Refund": return "ic_cat_quick_add_refund"
        case "Investment": return "ic_cat_quick_add_investment"
        case "Add account": return "ic_cat_semantic_wallet"
        case "Adjust balance": return "ic_cat_quick_add_adjust_balance"
        case "Workout": return "ic_cat_quick_add_workout"
        case "Mood": return "ic_cat_quick_add_mood"
        case "Sleep": return "ic_cat_quick_add_sleep"
        case "Habit": return "ic_cat_quick_add_habit"
        case "Recovery": return "ic_cat_quick_add_recovery"
        case "Meditation": return "ic_cat_quick_add_meditation"
        case "Plan": return "ic_cat_quick_add_plan"
        case "Wishlist": return "ic_cat_quick_add_wishlist"
        case "New goal": return "ic_cat_quick_add_new_goal"
        case "Challenge": return "ic_cat_quick_add_challenge"
        case "Important date": return "ic_cat_quick_add_important_date"
        case "Experience": return "ic_cat_quick_add_experience"
        case "Memory": return "ic_cat_quick_add_memory"
        case "Connection": return "ic_cat_quick_add_connection"
        case "Learning": return "ic_cat_quick_add_learning"
        case "Milestone": return "ic_cat_quick_add_milestone"
        case "Reflection": return "ic_cat_quick_add_reflection"
        default: return "ic_cat_quick_add_expense"
        }
    }
}

struct PersonalCatalogueIcon: View {
    let name: String
    var tint: Color = MomentraTokens.personal
    var size: CGFloat = 22
    var body: some View {
        Image(name)
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .foregroundStyle(tint)
            .accessibilityHidden(true)
    }
}

struct PersonalIllustration: View {
    let id: String
    var body: some View {
        Image("ill_\(id)")
            .resizable()
            .scaledToFit()
    }
}

struct PersonalFloatIllustration: View {
    let id: String
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var up = false
    var body: some View {
        PersonalIllustration(id: id)
            .offset(y: reduce ? 0 : (up ? -6 : 0))
            .onAppear {
                guard !reduce else { return }
                withAnimation(.easeInOut(duration: 2).repeatForever(autoreverses: true)) { up = true }
            }
    }
}

extension Font {
    static func jakarta(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        let name: String
        switch weight {
        case .medium: name = "PlusJakartaSans-Medium"
        case .semibold: name = "PlusJakartaSans-SemiBold"
        case .bold: name = "PlusJakartaSans-Bold"
        case .heavy, .black: name = "PlusJakartaSans-ExtraBold"
        default: name = "PlusJakartaSans-Regular"
        }
        return Font.custom(name, size: size)
    }
}

func personalSceneFor(_ title: String) -> String {
    let t = title.lowercased()
    if t.contains("money") || t.contains("expense") || t.contains("income") || t.contains("account") { return "money" }
    if t.contains("workout") || t.contains("fitness") { return "fitness" }
    if t.contains("sleep") || t.contains("recovery") || t.contains("meditation") { return "moon" }
    if t.contains("travel") || t.contains("plan") || t.contains("moment") { return "travel" }
    if t.contains("mood") || t.contains("people") || t.contains("connection") { return "heart" }
    if t.contains("memory") || t.contains("story") { return "book" }
    return "sun"
}

let liveQaFamilies: [(String, String, [String])] = PersonalScreenCatalogFamilies.qaFamilies.map { fam in
    if fam.0 == "Life & memories" {
        return (fam.0, fam.1, fam.2.filter { !["Gift", "Travel", "Hobby"].contains($0) })
    }
    return fam
}

func qaFamilyIndex(_ type: String) -> Int {
    liveQaFamilies.firstIndex(where: { $0.2.contains(type) }) ?? 0
}

func qaFamilyTitle(_ type: String) -> String {
    liveQaFamilies.indices.contains(qaFamilyIndex(type)) ? liveQaFamilies[qaFamilyIndex(type)].0 : type
}

func qaFamilyScene(_ type: String) -> String {
    switch qaFamilyTitle(type) {
    case "Money": return "money"
    case "My day": return "fitness"
    case "Make a plan": return "travel"
    case "Life & memories": return "book"
    default: return personalSceneFor(type)
    }
}

func qaModeLabel(_ type: String) -> String {
    switch type {
    case "Expense": return "Spent"
    case "Income": return "Received"
    case "Save money": return "Saved"
    case "Investment": return "Invest"
    case "Adjust balance": return "Adjust"
    case "Plan": return "Commitment"
    case "New goal": return "Goal"
    default: return type
    }
}

func qaFamilyModes(_ type: String) -> [(String, String)] {
    let types = (liveQaFamilies.indices.contains(qaFamilyIndex(type)) ? liveQaFamilies[qaFamilyIndex(type)].2 : []).filter { $0 != "Add account" }
    return types.map { ($0, qaModeLabel($0)) }
}

func qaModeColumns(_ type: String) -> Int { qaFamilyTitle(type) == "Money" ? 4 : 3 }

func accountSelectorLabel(_ account: PersonalAccount?, hideBalances: Bool) -> String {
    guard let account else { return "" }
    if hideBalances { return account.name }
    if let balance = account.balanceLabel, !balance.isEmpty { return "\(account.name) · \(balance)" }
    return account.name
}

func semanticIconName(_ name: String) -> String {
    let key = name.lowercased()
    if key.contains("food") || key.contains("dining") { return "ic_cat_semantic_utensils" }
    if key.contains("grocer") { return "ic_cat_semantic_basket" }
    if key.contains("coffee") { return "ic_cat_semantic_coffee" }
    if key.contains("transport") || key.contains("taxi") || key.contains("car") { return "ic_cat_semantic_car" }
    if key.contains("fuel") { return "ic_cat_semantic_fuel" }
    if key.contains("home") || key.contains("rent") { return "ic_cat_semantic_house" }
    if key.contains("health") { return "ic_cat_semantic_heart" }
    if key.contains("shop") || key.contains("cloth") { return "ic_cat_semantic_shirt" }
    if key.contains("travel") || key.contains("flight") { return "ic_cat_semantic_plane" }
    if key.contains("movie") { return "ic_cat_semantic_film" }
    if key.contains("learn") || key.contains("book") { return "ic_cat_semantic_book" }
    if key.contains("people") || key.contains("friend") || key.contains("family") { return "ic_cat_semantic_people" }
    if key.contains("work") || key.contains("salary") { return "ic_cat_semantic_brief" }
    if key.contains("bank") { return "ic_cat_semantic_bank" }
    if key.contains("cash") { return "ic_cat_semantic_cash" }
    if key.contains("card") { return "ic_cat_semantic_card" }
    if key.contains("wallet") { return "ic_cat_semantic_wallet" }
    if key.contains("save") { return "ic_cat_semantic_pig" }
    if key.contains("gift") { return "ic_cat_semantic_gift" }
    if key.contains("bill") { return "ic_cat_semantic_receipt" }
    if key.contains("invest") { return "ic_cat_semantic_chart" }
    if key.contains("walk") { return "ic_cat_semantic_walk" }
    if key.contains("fitness") || key.contains("workout") || key.contains("gym") { return "ic_cat_semantic_fitness" }
    if key.contains("sleep") || key.contains("bed") { return "ic_cat_semantic_bed" }
    if key.contains("mood") || key.contains("calm") || key.contains("happy") { return "ic_cat_semantic_heart" }
    return "ic_cat_semantic_tag"
}

func accountIconName(_ account: PersonalAccount?) -> String {
    switch account?.type.uppercased() {
    case "CASH": return "ic_cat_semantic_cash"
    case "CARD", "CREDIT": return "ic_cat_semantic_card"
    case "WALLET": return "ic_cat_semantic_wallet"
    case "INVESTMENT": return "ic_cat_semantic_chart"
    default: return "ic_cat_semantic_bank"
    }
}
