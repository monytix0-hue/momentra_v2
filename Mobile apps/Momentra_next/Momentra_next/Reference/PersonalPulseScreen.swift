import SwiftUI

/// Personal V4.5 Pulse — full prototype composition from HTML `pulse=`.
/// PREVIEW_FIXTURE values only — not live production balances.
struct PersonalPulseScreenFixture {
    var availableLabel = "₹6,000"
    var spendingPlanHint = "Room in your spending plan"
    var workoutMinutes = 45
    var workoutTargetMinutes = 60
    var sleepMinutes: Int? = 7 * 60 + 24
    var comingUpTitle = "Dinner with friends"
    var comingUpDate = "2026-12-17"
    var journeys: [(name: String, desc: String, progress: CGFloat)] = [
        ("Morning run streak", "Keep the rhythm going", 0.62),
        ("Weekend reset", "Rest, cook, reconnect", 0.28),
    ]
    var todayActivity = [
        "PREVIEW · Workout · 45 min",
        "PREVIEW · Expense · Coffee",
        "PREVIEW · Mood · Calm",
        "PREVIEW · Sleep · 7h 24m",
    ]
}

struct PersonalPulseScreen: View {
    var fixture = PersonalPulseScreenFixture()
    @State private var context: AppContextKind = .personal

    private var pct: Int {
        min(100, max(0, fixture.workoutMinutes * 100 / max(1, fixture.workoutTargetMinutes)))
    }

    private var sleepLabel: String {
        guard let m = fixture.sleepMinutes else { return "No record" }
        return "\(m / 60)h \(m % 60)m"
    }

    var body: some View {
        VStack(spacing: 0) {
            Text("PREVIEW_FIXTURE · Personal V4.5 Pulse composition · not live balances")
                .font(.system(size: 11))
                .foregroundStyle(MomentraTokens.personal)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.vertical, 6)

            header
            contextSwitcher

            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Life in motion.")
                                .font(.system(size: 28, weight: .bold))
                                .foregroundStyle(MomentraTokens.text)
                            Text("Your day so far")
                                .font(.system(size: 14))
                                .foregroundStyle(MomentraTokens.muted)
                        }
                        Spacer()
                        Image(systemName: "gearshape")
                            .foregroundStyle(MomentraTokens.muted)
                    }

                    moneyPanel
                    movementRecoveryPair
                    comingUpPanel

                    Text("Your journeys")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(MomentraTokens.text)
                    ForEach(Array(fixture.journeys.enumerated()), id: \.offset) { _, j in
                        journeyRow(j)
                    }
                    ghostButton("All Moments")

                    Text("Today’s activity")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(MomentraTokens.text)
                    ForEach(fixture.todayActivity, id: \.self) { line in
                        Text(line)
                            .font(.system(size: 14))
                            .foregroundStyle(MomentraTokens.text)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                            .background(MomentraTokens.card)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                    ghostButton("All activity")
                    ghostButton("Ask Momentra")
                    Text("Demo workspace · spending estimate includes seeded balances.")
                        .font(.system(size: 12))
                        .foregroundStyle(MomentraTokens.muted)
                        .padding(.vertical, 8)
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 16)
            }

            bottomNav
        }
        .background(MomentraTokens.canvas.ignoresSafeArea())
        .accessibilityLabel("Personal Pulse")
    }

    private var header: some View {
        ZStack {
            Text("momentra")
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
            HStack {
                Spacer()
                Text("+").font(.system(size: 22)).foregroundStyle(MomentraTokens.personal)
                Image(systemName: "person").foregroundStyle(MomentraTokens.text)
            }
            .padding(.horizontal, 12)
        }
        .frame(height: 48)
    }

    private var contextSwitcher: some View {
        ContextSwitcher(selected: $context)
            .padding(.horizontal, 16)
            .padding(.bottom, 8)
    }

    private var moneyPanel: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("MONEY")
                        .font(.system(size: 12))
                        .foregroundStyle(MomentraTokens.personal)
                    Text(fixture.availableLabel)
                        .font(.system(size: 42, weight: .bold))
                        .tracking(-1)
                        .foregroundStyle(MomentraTokens.text)
                    Text(fixture.spendingPlanHint)
                        .font(.system(size: 14))
                        .foregroundStyle(MomentraTokens.muted)
                }
                Spacer()
                RoundedRectangle(cornerRadius: 12)
                    .fill(MomentraTokens.sheet)
                    .frame(width: 105, height: 88)
                    .overlay(Text("💰").font(.system(size: 36)))
            }
            MomentraPrimaryButton(title: "Explore my money", accent: MomentraTokens.personal) {}
        }
        .padding(14)
        .background(MomentraTokens.card)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private var movementRecoveryPair: some View {
        HStack(alignment: .top, spacing: 9) {
            VStack(alignment: .leading, spacing: 8) {
                Text("MOVEMENT")
                    .font(.system(size: 12))
                    .foregroundStyle(Color(hex: 0xA8E6C7))
                ZStack {
                    Circle()
                        .stroke(Color(hex: 0x285853), lineWidth: 12)
                    Circle()
                        .trim(from: 0, to: CGFloat(pct) / 100)
                        .stroke(Color(hex: 0xA8E6C7), style: StrokeStyle(lineWidth: 12, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    VStack(spacing: 0) {
                        Text("\(fixture.workoutMinutes)")
                            .font(.system(size: 23, weight: .bold))
                            .foregroundStyle(MomentraTokens.text)
                        Text("minutes")
                            .font(.system(size: 12))
                            .foregroundStyle(Color(hex: 0xA8E6C7))
                    }
                }
                .frame(height: 100)
                Text("\(pct)% of example \(fixture.workoutTargetMinutes) min target")
                    .font(.system(size: 11))
                    .foregroundStyle(Color(hex: 0xA8E6C7))
            }
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: 180, alignment: .topLeading)
            .background(Color(hex: 0x173B39))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

            VStack(spacing: 8) {
                Text("RECOVERY")
                    .font(.system(size: 12))
                    .foregroundStyle(Color(hex: 0xD5C5F5))
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text("🌙")
                    .font(.system(size: 40))
                Text(sleepLabel)
                    .font(.system(size: 24, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
                Text("Recorded sleep today")
                    .font(.system(size: 11))
                    .foregroundStyle(Color(hex: 0xD5C5F5))
            }
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: 180)
            .background(Color(hex: 0x30264B))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
    }

    private var comingUpPanel: some View {
        HStack {
            VStack(alignment: .leading, spacing: 8) {
                Text("COMING UP")
                    .font(.system(size: 12))
                    .foregroundStyle(Color(hex: 0xF4D8AC))
                Text(fixture.comingUpTitle)
                    .font(.system(size: 20, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)
                Text(fixture.comingUpDate)
                    .font(.system(size: 12))
                    .foregroundStyle(Color(hex: 0xF4D8AC))
            }
            Spacer()
            Text(String(fixture.comingUpDate.suffix(2)))
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(Color(hex: 0x142438))
                .frame(width: 40, height: 40)
                .background(Color(hex: 0xF4D8AC))
                .clipShape(Circle())
        }
        .padding(14)
        .background(Color(hex: 0x3A3023))
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func journeyRow(_ j: (name: String, desc: String, progress: CGFloat)) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                RoundedRectangle(cornerRadius: 8)
                    .fill(MomentraTokens.sheet)
                    .frame(width: 48, height: 48)
                VStack(alignment: .leading, spacing: 2) {
                    Text("YOUR JOURNEY")
                        .font(.system(size: 11))
                        .foregroundStyle(MomentraTokens.personal)
                    Text(j.name)
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(MomentraTokens.text)
                    Text(j.desc)
                        .font(.system(size: 12))
                        .foregroundStyle(MomentraTokens.muted)
                }
                Spacer()
                Text("›").foregroundStyle(MomentraTokens.muted)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(MomentraTokens.sheet)
                    Capsule()
                        .fill(MomentraTokens.personal)
                        .frame(width: geo.size.width * j.progress)
                }
            }
            .frame(height: 6)
        }
        .padding(14)
        .background(MomentraTokens.card)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func ghostButton(_ title: String) -> some View {
        Text(title)
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(MomentraTokens.text)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(MomentraTokens.sheet)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private var bottomNav: some View {
        HStack {
            navItem("Pulse", "waveform.path.ecg", true)
            navItem("Moments", "square.stack.3d.up", false)
            Image(systemName: "plus")
                .foregroundStyle(MomentraTokens.inkOnAccent)
                .frame(width: 48, height: 48)
                .background(MomentraTokens.personal)
                .clipShape(Circle())
            navItem("Life", "heart", false)
            navItem("Memory", "clock.arrow.circlepath", false)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 8)
        .background(MomentraTokens.sheet)
    }

    private func navItem(_ title: String, _ system: String, _ selected: Bool) -> some View {
        VStack(spacing: 2) {
            Image(systemName: system)
                .foregroundStyle(selected ? MomentraTokens.personal : MomentraTokens.muted)
            Text(title)
                .font(.system(size: 10))
                .foregroundStyle(selected ? MomentraTokens.personal : MomentraTokens.muted)
        }
        .frame(maxWidth: .infinity)
    }
}
