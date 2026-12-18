import SwiftUI

enum PersonalScreenCatalogFamilies {
    static let qaFamilies: [(String, String, [String])] = [
        ("Money", "Spend, receive and save", ["Expense", "Income", "Transfer", "Save money", "Pay bill", "Refund", "Investment", "Add account", "Adjust balance"]),
        ("My day", "Move, rest and reflect", ["Workout", "Mood", "Sleep", "Habit", "Recovery", "Meditation"]),
        ("Make a plan", "Things you want to do", ["Plan", "Wishlist", "New goal", "Challenge", "Important date"]),
        ("Life & memories", "Things worth remembering", ["Experience", "Memory", "Connection", "Learning", "Milestone", "Reflection", "Gift", "Travel", "Hobby"]),
    ]
}

struct PersonalMomentsPage: View {
    let moments: [PersonalMomentCard]
    let wishes: [String]
    @Binding var filter: String
    var onNew: () -> Void
    var onWish: () -> Void
    var onOpen: (PersonalMomentCard) -> Void
    var onExploreSuggestion: () -> Void
    var onGear: () -> Void = {}
    var body: some View {
        PersonalPage {
            PersonalHeading(title: "Moments", subtitle: "Your journeys, big and small.", onGear: onGear)
            MomentraPrimaryButton(title: "+ New Moment", accent: MomentraTokens.personal, action: onNew)
            PersonalChipRow(labels: ["All", "Journeys", "Plans", "Wishlist"], selected: filter) { filter = $0 }
            if filter == "All" || filter == "Journeys" {
                if moments.isEmpty {
                    PersonalEmptyState(title: "Moments · First use", bodyText: "Capture a first record or set up money. No demo metrics.", action: "New Moment", onAction: onNew)
                } else {
                    ForEach(moments) { m in
                        PersonalCard(action: { onOpen(m) }) {
                            HStack {
                                PersonalFloatIllustration(id: m.typeCode.localizedCaseInsensitiveContains("LIFESTYLE") ? "travel" : (m.typeCode.localizedCaseInsensitiveContains("FUTURE") ? "book" : (m.typeCode.localizedCaseInsensitiveContains("RELATION") ? "heart" : "sun")))
                                    .frame(width: 56, height: 56)
                                VStack(alignment: .leading) {
                                    Text("YOUR JOURNEY").font(.jakarta(11)).foregroundStyle(MomentraTokens.personal)
                                    Text(m.title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                                    Text(m.status.isEmpty ? m.typeCode : m.status).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
                                }
                                Spacer()
                                Text("›").foregroundStyle(MomentraTokens.muted)
                            }
                            if let pct = m.progressPercent {
                                GeometryReader { geo in
                                    ZStack(alignment: .leading) {
                                        Capsule().fill(Color(hex: 0x285853))
                                        Capsule().fill(Color(hex: 0xA8E6C7)).frame(width: geo.size.width * CGFloat(pct) / 100)
                                    }
                                }
                                .frame(height: 6)
                            }
                        }
                    }
                }
            }
            if filter == "All" || filter == "Plans" || filter == "Wishlist" {
                PersonalH2(text: filter == "Wishlist" ? "Wishlist" : "Plans and aspirations")
                if filter != "Plans" {
                    if wishes.isEmpty { PersonalMuted(text: "Your wishlist is empty") }
                    ForEach(wishes, id: \.self) { wish in
                        PersonalCard { Text(wish).foregroundStyle(MomentraTokens.text) }
                    }
                    PersonalGhostButton(label: "+ Add a wish", action: onWish)
                }
            }
            if filter == "All" {
                PersonalH2(text: "Discovered for you")
                PersonalCard {
                    Text("CAPTURE SUGGESTION").font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
                    Text("A new adventure?").font(.jakarta(18, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    PersonalMuted(text: "A capture suggestion into Create a Moment. This is not a live Gmail fact.")
                    PersonalGhostButton(label: "Review & create", action: onExploreSuggestion)
                }
                PersonalH2(text: "Connected activity")
                PersonalMuted(text: "Live records appear from the Personal activity feed.")
            }
        }
    }
}

struct PersonalAddPage: View {
    @Binding var selectedFamily: Int
    @Binding var smartText: String
    let pendingCount: Int
    var onAction: (String) -> Void
    var onInterpret: () -> Void
    var onInbox: () -> Void
    private let familyArt = ["money", "fitness", "travel", "book"]
    var body: some View {
        PersonalPage {
            PersonalH1(text: "Capture your life.")
            PersonalMuted(text: "What would you like to capture?")
            PersonalCaptureStudioCard()
            Spacer().frame(height: 12)
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                ForEach(Array(liveQaFamilies.enumerated()), id: \.offset) { i, fam in
                    PersonalCard(action: {
                        let expanding = selectedFamily != i
                        selectedFamily = expanding ? i : -1
                        if expanding, let first = fam.2.first { onAction(first) }
                    }) {
                        PersonalFloatIllustration(id: familyArt[min(i, familyArt.count - 1)]).frame(height: 56)
                        Text(fam.0).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        PersonalMuted(text: fam.1)
                    }
                }
            }
            if selectedFamily >= 0 && selectedFamily < liveQaFamilies.count {
                let fam = liveQaFamilies[selectedFamily]
                PersonalH2(text: fam.0)
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                    ForEach(fam.2, id: \.self) { action in
                        PersonalCard(action: { onAction(action) }) {
                            PersonalCatalogueIcon(name: PersonalQAIcons.catalogue(action))
                            Text(action).font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                        }
                    }
                }
            }
            PersonalH2(text: "Quick shortcuts")
            HStack {
                ForEach(["Expense", "Workout", "Add account"], id: \.self) { action in
                    PersonalCard(action: { onAction(action) }) {
                        PersonalFloatIllustration(id: action == "Workout" ? "fitness" : "money").frame(height: 40)
                        Text(action).font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                    }
                }
            }
            PersonalCard {
                Text("Smart Capture").font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                PersonalMuted(text: "Tell us what happened.")
                PersonalField(label: "Smart Capture", value: $smartText, placeholder: "Spent 450 on dinner")
                PersonalGhostButton(label: "Interpret & review", action: onInterpret)
                PersonalMuted(text: "Smart Capture does not post money. Review is required.")
            }
            PersonalCard {
                Text("\(pendingCount) automatic captures").foregroundStyle(MomentraTokens.text)
                PersonalGhostButton(label: "Review", action: onInbox)
            }
        }
    }
}

struct PersonalLifePage: View {
    @Binding var period: String
    let bundle: PersonalLoadBundle
    var hideBalances: Bool
    var onMoney: () -> Void
    var onDomain: (String) -> Void
    var onDecision: () -> Void
    var onGear: () -> Void = {}
    var body: some View {
        let periodRows = PersonalPulseMapper.lifePeriodRows(bundle.activity, period: period)
        let spend = periodRows.filter { ["Expense", "Pay bill"].contains(PersonalActivityFilters.typeOf($0)) }
        let groupedByCategory = Dictionary(grouping: spend) { row -> String in
            row.payload["category"] ?? row.payload["lifeAreaCode"] ?? "Other"
        }
        let groupedAmounts: [(label: String, amount: Double)] = groupedByCategory.map { key, rows in
            let amounts = rows.compactMap { row -> Double? in
                guard let label = row.amountLabel else { return nil }
                let digits = label.filter { $0.isNumber || $0 == "." }
                return Double(digits)
            }
            return (label: key, amount: amounts.reduce(0, +))
        }
        let grouped = groupedAmounts.sorted { $0.amount > $1.amount }.prefix(7)
        let totalNum = grouped.reduce(0.0) { $0 + $1.amount }
        let total = hideBalances ? "••••" : (totalNum == 0 ? "—" : MoneyFormat.grouped(totalNum))
        let balances: [Double] = bundle.accounts.compactMap { account in
            guard let label = account.balanceLabel else { return nil }
            let digits = label.filter { $0.isNumber || $0 == "." || $0 == "-" }
            return Double(digits)
        }
        let accountsNet: String = {
            if hideBalances { return "••••" }
            if balances.isEmpty {
                return bundle.accounts.isEmpty ? "—" : "\(bundle.accounts.count) accounts"
            }
            return MoneyFormat.grouped(balances.reduce(0, +))
        }()
        PersonalPage {
            PersonalHeading(title: "Your Life", subtitle: "Understand where your resources go.", onGear: onGear)
            PersonalChipRow(labels: ["Today", "Week", "Month", "Year"], selected: period) { period = $0 }
            PersonalCard {
                Text("YOUR MONEY · \(period.uppercased())").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal)
                Text(total).font(.jakarta(36, weight: .bold)).foregroundStyle(MomentraTokens.text)
                if grouped.isEmpty {
                    PersonalMuted(text: "No spending recorded for this period.")
                } else {
                    LifeSpendChart(entries: Array(grouped))
                }
                HStack {
                    PersonalMuted(text: "Recorded spending")
                    Spacer()
                    Button("View MyMoney ›", action: onMoney).foregroundStyle(MomentraTokens.personal)
                }
            }
            PersonalH2(text: "Explore your life")
            let timeCount = periodRows.filter { PersonalActivityFilters.htmlDomains35["Time"]?.contains(PersonalActivityFilters.typeOf($0)) == true }.count
            let workoutCount = periodRows.filter { PersonalActivityFilters.typeOf($0) == "Workout" }.count
            let sleepMin = periodRows.filter { PersonalActivityFilters.typeOf($0) == "Sleep" }.compactMap(PersonalPulseMapper.durationMinutes).reduce(0, +)
            let sleepHas = periodRows.contains { PersonalActivityFilters.typeOf($0) == "Sleep" }
            let tiles: [(String, String, String, String, String, UInt32)] = [
                ("Money", "MyMoney", accountsNet, "Recorded net account balance", "ic_cat_semantic_wallet", 0xA9DCF4),
                ("Time", "My Time", PersonalPulseMapper.pluralCount(timeCount, singular: "plan", plural: "plans", empty: "No plans"), "Recorded plans", "ic_cat_semantic_calendar", 0xF4D8AC),
                ("Fitness", "My Fitness", PersonalPulseMapper.pluralCount(workoutCount, singular: "workout", plural: "workouts", empty: "No workouts"), "Recorded sessions", "ic_cat_semantic_fitness", 0xA8E6C7),
                ("Recovery", "My Recovery", PersonalPulseMapper.durationLabel(sleepHas && sleepMin > 0 ? sleepMin : nil), "Recorded sleep", "ic_cat_semantic_bed", 0xD5C5F5),
                ("Growth", "My Growth", PersonalPulseMapper.pluralCount(periodRows.filter { PersonalActivityFilters.htmlDomains35["Growth"]?.contains(PersonalActivityFilters.typeOf($0)) == true }.count, singular: "record", plural: "records", empty: "No records"), "Selected period", "ic_cat_semantic_sprout", 0xC5E88C),
                ("People", "My People", PersonalPulseMapper.pluralCount(periodRows.filter { PersonalActivityFilters.htmlDomains35["People"]?.contains(PersonalActivityFilters.typeOf($0)) == true }.count, singular: "record", plural: "records", empty: "No records"), "Selected period", "ic_cat_semantic_people", 0xEBA7BB),
                ("Experiences", "My Experiences", PersonalPulseMapper.pluralCount(periodRows.filter { PersonalActivityFilters.htmlDomains35["Experiences"]?.contains(PersonalActivityFilters.typeOf($0)) == true }.count, singular: "record", plural: "records", empty: "No records"), "Selected period", "ic_cat_semantic_mountain", 0xFFC3AD),
                ("Future", "My Future", PersonalPulseMapper.pluralCount(periodRows.filter { PersonalActivityFilters.htmlDomains35["Future"]?.contains(PersonalActivityFilters.typeOf($0)) == true }.count, singular: "record", plural: "records", empty: "No records"), "Selected period", "ic_cat_semantic_trophy", 0x91A8FF),
            ]
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                ForEach(tiles, id: \.0) { key, title, value, sub, icon, tone in
                    PersonalCard(action: { key == "Money" ? onMoney() : onDomain(key) }) {
                        HStack {
                            PersonalCatalogueIcon(name: icon, tint: Color(hex: tone), size: 26)
                            Spacer()
                            Text("›").font(.jakarta(18)).foregroundStyle(MomentraTokens.muted)
                        }
                        Text(title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        Text(value).font(.jakarta(20, weight: .bold)).foregroundStyle(Color(hex: tone))
                        PersonalMuted(text: sub)
                    }
                    .frame(minHeight: 124, alignment: .topLeading)
                }
            }
        }
    }
}

private struct LifeSpendChart: View {
    let entries: [(label: String, amount: Double)]
    var body: some View {
        let maxAmt = max(entries.map(\.amount).max() ?? 1, 1)
        VStack(spacing: 4) {
            HStack(alignment: .bottom, spacing: 8) {
                ForEach(Array(entries.enumerated()), id: \.offset) { i, entry in
                    RoundedRectangle(cornerRadius: 6)
                        .fill(MomentraTokens.personal.opacity(min(1, 0.55 + Double(i) * 0.06)))
                        .frame(width: 32, height: max(8, 102 * CGFloat(entry.amount / maxAmt)))
                        .frame(maxWidth: .infinity)
                }
            }
            .frame(height: 145, alignment: .bottom)
            HStack {
                ForEach(Array(entries.enumerated()), id: \.offset) { _, entry in
                    Text(String(entry.label.prefix(7)))
                        .font(.jakarta(8))
                        .foregroundStyle(Color(hex: 0xAABDD0))
                        .lineLimit(1)
                        .frame(maxWidth: .infinity)
                }
            }
        }
    }
}

struct PersonalMemoryPage: View {
    @Binding var filter: String
    @Binding var storyPeriod: String
    let bundle: PersonalLoadBundle
    var previewFixture: Bool
    var onStory: () -> Void
    var onAdd: () -> Void
    var onActivity: () -> Void
    var onStoryTheme: (String) -> Void = { _ in }
    var onGear: () -> Void = {}
    var savedStories: [String] = []
    var onManageStories: () -> Void = {}
    var body: some View {
        let chips = ["All"] + Array(PersonalActivityFilters.htmlDomains35.keys)
        let date: ActivityDateFilter = storyPeriod == "Week" ? .Week : (storyPeriod == "Year" ? .Year : .Month)
        let periodRows = bundle.activity.filter { PersonalActivityFilters.matchesDate($0, date: date) }
        let rows = periodRows.filter { row in
            filter == "All" || (PersonalActivityFilters.htmlDomains35[filter] ?? []).contains {
                $0.caseInsensitiveCompare(PersonalActivityFilters.typeOf(row)) == .orderedSame
            }
        }
        let milestones = periodRows.filter { PersonalActivityFilters.typeOf($0).caseInsensitiveCompare("Milestone") == .orderedSame }
        let themes: [(String, String, String, UInt32, UInt32)] = [
            ("All", "My recap", "book", 0xD5C5F5, 0x30264B),
            ("Money", "Money", "money", 0x76D9FA, 0x102D40),
            ("Fitness", "Fitness", "fitness", 0xA8E6C7, 0x173B39),
            ("Experiences", "Experiences", "travel", 0xFFC3AD, 0x3B2C29),
            ("Growth", "Growth", "book", 0xC5E88C, 0x293322),
            ("Recovery", "Recovery", "moon", 0xD5C5F5, 0x30264B),
            ("People", "People", "heart", 0xEBA7BB, 0x39283B),
            ("Time", "My Time", "travel", 0xF4D8AC, 0x3A3023),
            ("Future", "My Future", "travel", 0x91A8FF, 0x252D49),
        ]
        PersonalPage {
            PersonalHeading(title: "Memory", subtitle: "Your journey, worth remembering.", onGear: onGear)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(themes, id: \.0) { key, label, art, tone, fill in
                        Button { onStoryTheme(key) } label: {
                            VStack {
                                Circle().fill(Color(hex: fill)).frame(width: 56, height: 56)
                                    .overlay(Circle().stroke(Color(hex: tone), lineWidth: 2))
                                    .overlay(PersonalIllustration(id: art).frame(width: 32, height: 32))
                                Text(label).font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
                            }
                        }.buttonStyle(.plain)
                    }
                }
            }
            PersonalChipRow(labels: ["Week", "Month", "Year"], selected: storyPeriod) { storyPeriod = $0 }
            VStack(alignment: .leading, spacing: 8) {
                Text("YOUR \(storyPeriod.uppercased()) IN MOMENTS").font(.jakarta(12)).foregroundStyle(Color(hex: 0xD5C5F5))
                PersonalFloatIllustration(id: "book").frame(height: 72)
                Text(storyPeriod == "Month" ? "A month of becoming." : "Look how far you have come.").font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.text)
                PersonalMuted(text: "\(rows.count) activities · \(milestones.count) milestones")
                if previewFixture { PersonalMuted(text: "PREVIEW_FIXTURE gallery uses live-shaped rows, never production seeds.") }
                MomentraPrimaryButton(title: "Relive my \(storyPeriod.lowercased())", accent: MomentraTokens.personal, action: onStory)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(hex: 0x30264B))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            PersonalH2(text: "Saved Stories")
            if savedStories.isEmpty { PersonalMuted(text: "Save a Story to keep it here.") }
            ForEach(savedStories, id: \.self) { story in
                PersonalCard { Text(story).foregroundStyle(MomentraTokens.text) }
            }
            if !savedStories.isEmpty { PersonalGhostButton(label: "Manage", action: onManageStories) }
            PersonalH2(text: "Milestones")
            if milestones.isEmpty {
                PersonalMuted(text: "Nothing recorded yet.")
            } else {
                ForEach(milestones) { row in
                    PersonalHistoryRow(
                        title: row.title,
                        meta: "\(PersonalActivityFilters.typeOf(row)) · \(row.occurredAt.prefix(10))",
                        trailing: personalHistoryTrailing(row, hideBalances: false),
                        icon: personalActivityIcon(row),
                        action: onActivity
                    )
                }
            }
            PersonalH2(text: "Little moments")
            let little = rows.filter { ["Memory", "Experience", "Reflection"].contains(PersonalActivityFilters.typeOf($0)) }
            if little.isEmpty {
                PersonalMuted(text: "Nothing recorded yet.")
            } else {
                ForEach(little) { row in
                    PersonalHistoryRow(
                        title: row.title,
                        meta: "\(PersonalActivityFilters.typeOf(row)) · \(row.occurredAt.prefix(10))",
                        trailing: personalHistoryTrailing(row, hideBalances: false),
                        icon: personalActivityIcon(row),
                        action: onActivity
                    )
                }
            }
            PersonalH2(text: "Activity history")
            PersonalGhostButton(label: "View all recorded activities", action: onActivity)
        }
    }
}

struct PersonalActivityPage: View {
    let rows: [PersonalActivityRow]
    @Binding var search: String
    @Binding var typeSelect: String
    @Binding var domain: ActivityDomainFilter
    @Binding var date: ActivityDateFilter
    @Binding var kind: ActivityKindFilter
    var onOpen: (PersonalActivityRow) -> Void
    var onClose: () -> Void = {}
    var body: some View {
        let types = ["All"] + Array(Set(rows.map { PersonalActivityFilters.typeOf($0) })).sorted()
        let filtered = PersonalActivityFilters.apply(rows, search: search, typeSelect: typeSelect, domain: domain, date: date, kind: kind)
        let grouped = Dictionary(grouping: filtered) { PersonalActivityFilters.groupingLabel($0.occurredAt) }
        PersonalSheet(title: "Activity center", scene: "sun", onClose: onClose) {
            PersonalField(label: "Search activities", value: $search, placeholder: "Search activities")
            PersonalChipRow(labels: Array(types.prefix(12)), selected: typeSelect) { typeSelect = $0 }
            PersonalMuted(text: "Domain")
            PersonalChipRow(labels: ActivityDomainFilter.allCases.map(\.rawValue), selected: domain.rawValue) { domain = ActivityDomainFilter(rawValue: $0) ?? .All }
            PersonalMuted(text: "Date")
            PersonalChipRow(labels: ActivityDateFilter.allCases.map(\.rawValue), selected: date.rawValue) { date = ActivityDateFilter(rawValue: $0) ?? .Year }
            PersonalMuted(text: "Kind")
            PersonalChipRow(labels: ActivityKindFilter.allCases.map(\.rawValue), selected: kind.rawValue) { kind = ActivityKindFilter(rawValue: $0) ?? .`Any` }
            PersonalCard {
                Text("Insights").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal)
                PersonalMuted(text: "\(filtered.count) records in this filter combination")
            }
            if filtered.isEmpty {
                PersonalEmptyState(title: "No activity recorded", bodyText: "Log activity to start the timeline.", action: "Close", onAction: onClose)
            }
            ForEach(grouped.keys.sorted(), id: \.self) { label in
                PersonalH2(text: label)
                ForEach(grouped[label] ?? []) { row in
                    PersonalCard(action: { onOpen(row) }) {
                        HStack {
                            PersonalFloatIllustration(id: personalSceneFor(row.typeLabel.isEmpty ? row.title : row.typeLabel)).frame(width: 36, height: 36)
                            VStack(alignment: .leading) {
                                Text(row.title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                                PersonalMuted(text: "\(PersonalActivityFilters.typeOf(row)) · \(row.occurredAt.prefix(10))")
                            }
                            Spacer()
                            if let amount = row.amountLabel { Text(amount).foregroundStyle(MomentraTokens.text) }
                            Text("View").font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                                .padding(.horizontal, 12).padding(.vertical, 8)
                                .background(MomentraTokens.card)
                                .clipShape(RoundedRectangle(cornerRadius: 12))
                        }
                    }
                }
            }
        }
    }
}

struct PersonalMoneyHome: View {
    let bundle: PersonalLoadBundle
    var hideBalances: Bool
    var previewFixture: Bool = false
    var onOpen: (String) -> Void
    var onRecord: () -> Void
    var onBack: () -> Void = {}
    var body: some View {
        let monthRows = PersonalPulseMapper.lifePeriodRows(bundle.activity, period: "Month")
        let incomeAmt = monthRows.filter { PersonalActivityFilters.typeOf($0) == "Income" }.compactMap { $0.amountLabel?.filter { $0.isNumber || $0 == "." } }.compactMap(Double.init).reduce(0, +)
        let spentAmt = monthRows.filter { PersonalActivityFilters.typeOf($0) == "Expense" }.compactMap { $0.amountLabel?.filter { $0.isNumber || $0 == "." } }.compactMap(Double.init).reduce(0, +)
        let balances = bundle.accounts.compactMap { $0.balanceLabel?.filter { $0.isNumber || $0 == "." || $0 == "-" } }.compactMap(Double.init)
        let net = hideBalances ? "••••" : (balances.isEmpty ? (bundle.accounts.isEmpty ? "—" : "\(bundle.accounts.count) accounts") : MoneyFormat.grouped(balances.reduce(0, +)))
        PersonalSheet(title: "MyMoney", scene: "money", onClose: onBack) {
            if previewFixture { PersonalMuted(text: "PREVIEW_FIXTURE · gallery composition, not production balances") }
            PersonalCard {
                Text("RECORDED NET BALANCE").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
                Text(net).font(.jakarta(32, weight: .bold)).foregroundStyle(MomentraTokens.personal)
                HStack {
                    VStack(alignment: .leading) {
                        PersonalMuted(text: "Income this month")
                        Text(hideBalances ? "••••" : (incomeAmt == 0 ? "—" : MoneyFormat.grouped(incomeAmt))).font(.jakarta(20, weight: .bold)).foregroundStyle(Color(hex: 0xA8E6C7))
                    }
                    Spacer()
                    VStack(alignment: .leading) {
                        PersonalMuted(text: "Spent this month")
                        Text(hideBalances ? "••••" : (spentAmt == 0 ? "—" : MoneyFormat.grouped(spentAmt))).font(.jakarta(20, weight: .bold)).foregroundStyle(Color(hex: 0xFFC3AD))
                    }
                }
                PersonalMuted(text: "Spending plan · \(bundle.pulse.remainingLabel)")
            }
            PersonalH2(text: "Your accounts")
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    if bundle.accounts.isEmpty { PersonalMuted(text: "No accounts yet") }
                    ForEach(bundle.accounts) { acc in
                        PersonalCard(action: { onOpen("Accounts") }) {
                            PersonalCatalogueIcon(name: accountIconName(acc), size: 22)
                            Text(acc.name).foregroundStyle(MomentraTokens.text)
                            PersonalMuted(text: acc.type)
                            Text(hideBalances ? "••••" : (acc.balanceLabel ?? acc.currency)).foregroundStyle(MomentraTokens.personal)
                        }
                    }
                }
            }
            PersonalH2(text: "Manage your money")
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                ForEach(["Accounts", "Transactions", "Budgets", "Bills", "Subscriptions", "Savings", "Investments", "Loans", "Net worth", "Reports", "Money Inbox"], id: \.self) { name in
                    PersonalMenuTile(title: name, icon: personalSurfaceIcon(name), action: { onOpen(name) })
                }
            }
            MomentraPrimaryButton(title: "Record money", accent: MomentraTokens.personal, action: onRecord)
        }
    }
}

struct PersonalDomainPage: View {
    let domain: String
    let rows: [PersonalActivityRow]
    var onCapture: () -> Void
    var onMoney: () -> Void
    var onClose: () -> Void

    var body: some View {
        let title = domain == "Money" ? "MyMoney" : "My \(domain)"
        PersonalSheet(title: title, scene: personalSceneFor(title), onClose: onClose) {
            PersonalCard {
                Text("CAPTURED IN THIS WORKSPACE").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
                Text("\(rows.count)").font(.jakarta(32, weight: .bold)).foregroundStyle(MomentraTokens.personal)
                PersonalMuted(text: "Records")
            }
            if domain == "Money" { PersonalGhostButton(label: "Open MyMoney", action: onMoney) }
            if rows.isEmpty { PersonalMuted(text: "Nothing captured here yet.") }
            ForEach(rows) { row in
                PersonalCard { Text(row.title).foregroundStyle(MomentraTokens.text) }
            }
            PersonalGhostButton(label: "Capture something", action: onCapture)
        }
    }
}
