import SwiftUI

struct PersonalPulseLive: View {
    let pulse: PersonalPulseSnapshot
    var loading: Bool
    var hideBalances: Bool
    var previewFixture: Bool
    var todayRows: [PersonalActivityRow] = []
    var onExploreMoney: () -> Void
    var onMovement: () -> Void
    var onRecovery: () -> Void
    var onComingUp: () -> Void
    var onAllMoments: () -> Void
    var onAllActivity: () -> Void
    var onAsk: () -> Void
    var onReviewAttention: () -> Void
    var onMoment: (PersonalMomentCard) -> Void
    var onActionCenter: () -> Void = {}
    var onDecisionStudio: () -> Void = {}
    var onConnections: () -> Void = {}
    var onGear: () -> Void = {}
    var onConnect: () -> Void = {}
    var onCapture: () -> Void = {}
    var onRetry: () -> Void = {}

    private var pct: Int { min(100, max(0, pulse.workoutMinutes * 100 / 60)) }
    private var sleepLabel: String {
        guard let m = pulse.sleepMinutes else { return "No record" }
        return "\(m / 60)h \(m % 60)m"
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                if previewFixture {
                    Text("PREVIEW_FIXTURE · Personal V4.5 Pulse composition · not live balances")
                        .font(.jakarta(12)).foregroundStyle(MomentraTokens.personal)
                }
                if loading { Text("Loading Pulse…").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal) }
                if let err = pulse.loadError {
                    PersonalInlineError(text: err, onRetry: onRetry)
                }
                PersonalHeading(title: "Life in motion.", subtitle: "Your day so far", onGear: onGear)
                if pulse.cold && !previewFixture {
                    PersonalEmptyState(title: "Make today yours.", bodyText: "Connect money or capture a first record. Widgets stay visible with live empty values.", action: "Capture", onAction: onCapture)
                    PersonalGhostButton(label: "Connect", action: onConnect)
                }
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        VStack(alignment: .leading) {
                            Text("MONEY").font(.jakarta(12)).foregroundStyle(MomentraTokens.personal)
                            Text(hideBalances ? "••••" : PersonalLoadCopy.unavailableMoney(pulse.spendLabel))
                                .font(.jakarta(42, weight: .bold)).foregroundStyle(MomentraTokens.text)
                            Text(pulse.moneyHint).font(.jakarta(14)).foregroundStyle(MomentraTokens.muted)
                            let remaining = PersonalLoadCopy.unavailableMoney(pulse.remainingLabel)
                            Text("Remaining · \(remaining)")
                                .font(.jakarta(13))
                                .foregroundStyle(remaining == "—" ? Color(hex: 0xFF9CAE) : MomentraTokens.muted)
                        }
                        Spacer()
                        PersonalFloatIllustration(id: "money").frame(width: 105, height: 88)
                    }
                    MomentraPrimaryButton(title: "Explore my money", accent: MomentraTokens.personal, action: onExploreMoney)
                }
                .padding(14)
                .background {
                    AmbientPulsePanelBackground(
                        start: AmbientDarkC.pulseMoneyStart,
                        end: AmbientDarkC.pulseMoneyEnd,
                        border: AmbientDarkC.of(.personal).cardBorder
                    )
                }

                HStack(spacing: 9) {
                    Button(action: onMovement) {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("MOVEMENT").font(.jakarta(12)).foregroundStyle(Color(hex: 0xA8E6C7))
                            ZStack {
                                Circle().stroke(Color(hex: 0x285853), lineWidth: 12)
                                Circle()
                                    .trim(from: 0, to: CGFloat(pct) / 100)
                                    .stroke(Color(hex: 0xA8E6C7), style: StrokeStyle(lineWidth: 12, lineCap: .round))
                                    .rotationEffect(.degrees(-90))
                                VStack(spacing: 0) {
                                    Text("\(pulse.workoutMinutes)").font(.jakarta(23, weight: .bold)).foregroundStyle(MomentraTokens.text)
                                    Text("minutes").font(.jakarta(12)).foregroundStyle(Color(hex: 0xA8E6C7))
                                }
                            }
                            .frame(maxWidth: .infinity)
                            .frame(height: 100)
                            Text(pulse.workoutMinutes == 0 ? "No workout recorded today" : "\(pct)% of example 60 min target")
                                .font(.jakarta(11)).foregroundStyle(Color(hex: 0xA8E6C7))
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, minHeight: 180, alignment: .leading)
                        .background {
                            AmbientPulsePanelBackground(
                                start: AmbientDarkC.pulseMovementStart,
                                end: AmbientDarkC.pulseMovementEnd,
                                border: AmbientDarkC.pulseMovementBorder
                            )
                        }
                    }.buttonStyle(.plain)
                    Button(action: onRecovery) {
                        VStack {
                            Text("RECOVERY").font(.jakarta(12)).foregroundStyle(Color(hex: 0xD5C5F5)).frame(maxWidth: .infinity, alignment: .leading)
                            PersonalFloatIllustration(id: "moon").frame(height: 56)
                            Spacer()
                            Text(sleepLabel).font(.jakarta(24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                            Text("Recorded sleep today").font(.jakarta(11)).foregroundStyle(Color(hex: 0xD5C5F5))
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, minHeight: 180)
                        .background {
                            AmbientPulsePanelBackground(
                                start: AmbientDarkC.pulseRecoveryStart,
                                end: AmbientDarkC.pulseRecoveryEnd,
                                border: AmbientDarkC.pulseRecoveryBorder
                            )
                        }
                    }.buttonStyle(.plain)
                }

                Button(action: onComingUp) {
                    HStack {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("COMING UP").font(.jakarta(12)).foregroundStyle(Color(hex: 0xF4D8AC))
                            Text(pulse.comingUpTitle).font(.jakarta(20, weight: .bold)).foregroundStyle(MomentraTokens.text)
                            Text(pulse.comingUpDate).font(.jakarta(12)).foregroundStyle(Color(hex: 0xF4D8AC))
                        }
                        Spacer()
                        Circle().fill(Color(hex: 0xF4D8AC)).frame(width: 40, height: 40)
                            .overlay(Text(String(pulse.comingUpDate.filter(\.isNumber).suffix(2)).isEmpty ? "+" : String(pulse.comingUpDate.filter(\.isNumber).suffix(2))).font(.jakarta(14, weight: .bold)).foregroundStyle(Color(hex: 0x142438)))
                    }
                    .padding(14)
                    .background {
                        AmbientPulsePanelBackground(
                            start: AmbientDarkC.pulseComingStart,
                            end: AmbientDarkC.pulseComingEnd,
                            border: AmbientDarkC.pulseComingBorder
                        )
                    }
                }.buttonStyle(.plain)

                PersonalH2(text: "Your journeys")
                if pulse.journeys.isEmpty {
                    PersonalEmptyState(title: "No journeys yet", bodyText: "Personal Quick Adds do not require a Moment. Create a journey when you are ready.", action: "New Moment", onAction: onAllMoments)
                } else {
                    ForEach(Array(pulse.journeys.prefix(2))) { j in
                        PersonalCard(action: { onMoment(j) }) {
                            HStack(alignment: .center, spacing: 8) {
                                PersonalFloatIllustration(id: j.title.localizedCaseInsensitiveContains("fit") || j.typeCode.localizedCaseInsensitiveContains("LIFE") ? "fitness" : (j.title.localizedCaseInsensitiveContains("travel") || j.title.localizedCaseInsensitiveContains("holiday") ? "travel" : "book"))
                                    .frame(width: 88, height: 72)
                                VStack(alignment: .leading, spacing: 4) {
                                    Text("YOUR JOURNEY").font(.jakarta(11)).foregroundStyle(MomentraTokens.personal)
                                    Text(j.title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                                    Text(j.status.isEmpty ? j.typeCode : j.status).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
                                }
                                Spacer()
                                Text("›").font(.jakarta(20)).foregroundStyle(MomentraTokens.muted)
                            }
                            if let progress = j.progressPercent {
                                GeometryReader { geo in
                                    ZStack(alignment: .leading) {
                                        Capsule().fill(Color(hex: 0x285853))
                                        Capsule().fill(Color(hex: 0xA8E6C7)).frame(width: geo.size.width * CGFloat(min(100, max(0, progress))) / 100)
                                    }
                                }
                                .frame(height: 6)
                            }
                        }
                    }
                }
                PersonalGhostButton(label: "All Moments", action: onAllMoments)
                PersonalH2(text: "Need attention")
                PersonalCard {
                    HStack(spacing: 10) {
                        PersonalCatalogueIcon(name: "ic_cat_semantic_receipt", size: 26)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Automatic captures").foregroundStyle(MomentraTokens.text)
                            PersonalMuted(text: "\(pulse.attentionCount) records to review")
                        }
                        Spacer()
                        PersonalCompactAction(label: "Review", action: onReviewAttention)
                    }
                }
                PersonalH2(text: "Today's activity")
                if !todayRows.isEmpty {
                    ForEach(todayRows) { row in
                        PersonalHistoryRow(
                            title: row.title,
                            meta: "\(PersonalActivityFilters.typeOf(row)) · \(row.occurredAt.prefix(10))",
                            trailing: personalHistoryTrailing(row, hideBalances: hideBalances),
                            icon: personalActivityIcon(row)
                        )
                    }
                } else if !pulse.todayActivity.isEmpty {
                    ForEach(pulse.todayActivity, id: \.self) { line in
                        PersonalHistoryRow(title: line, meta: "Today", trailing: "›", icon: personalSurfaceIcon(line))
                    }
                } else {
                    PersonalCard { PersonalMuted(text: "Nothing captured here yet.") }
                }
                MomentraPrimaryButton(title: "Can I afford something?", accent: MomentraTokens.personal, action: onAsk)
                PersonalGhostButton(label: "All activity", action: onAllActivity)
                PersonalH2(text: "More")
                let more: [(String, String, () -> Void)] = [
                    ("Action center", "ic_cat_semantic_receipt", onActionCenter),
                    ("Decision studio", "ic_cat_semantic_target", onDecisionStudio),
                    ("Connections", "ic_cat_semantic_wallet", onConnections),
                ]
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                    ForEach(more, id: \.0) { item in
                        PersonalMenuTile(title: item.0, icon: item.1, action: item.2)
                    }
                }
            }
            .padding(.horizontal, 12)
        }
    }
}
