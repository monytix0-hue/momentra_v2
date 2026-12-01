import SwiftUI

/**
 Figma "Zone — client campaign" chrome (MKT-*-v12 · Brightline). Small views only — the
 hub body stays shallow (see OperatingMomentHubView stack-depth guard).
 Keep in lockstep with `ClientMarketingFigmaViews.kt` on Android.
 */
enum ClientMktPalette {
    static let text = OperatingV12.sectionTitle            // #F8FAFC
    static let muted = OperatingV12.subtitle               // #94A3B8
    static let accent = BusinessTokens.Colors.marketingAccent      // #6366F1
    static let violet = BusinessTokens.Colors.marketingAccentSoft  // #8B5CF6
    static let green = OperatingV12.green                  // #22C55E
    static let amber = OperatingV12.amber                  // #F59E0B
    static let red = OperatingV12.red                      // #EF4444
    static let rose = Color(hex: "#F43F5E")
    static let viewAll = Color(hex: "#818CF8")
    static let pulseCard = BusinessTokens.Colors.marketingSurface  // #1E1B4B
    static let pulseInset = BusinessTokens.Colors.marketingInset   // #120F30
    static let boardCard = Color(hex: "#1E293B")
    static let chipFill = Color(hex: "#334155")
    static let chipBorder = Color(hex: "#475569")
    static let heroLabel = Color(hex: "#C7D2FE")
    static let storyInk = Color(hex: "#04110C")

    static func tone(_ tone: ClientMktTone) -> Color {
        switch tone {
        case .text: return text
        case .muted: return muted
        case .accent: return accent
        case .violet: return violet
        case .green: return green
        case .amber: return amber
        case .red: return red
        case .rose: return rose
        }
    }
}

// MARK: - Context chips

struct ClientMktContextChip: View {
    let chip: ClientMktChip

    var body: some View {
        Text(chip.label)
            .font(v12Font(12, weight: chip.selected ? .bold : .medium))
            .foregroundStyle(chip.selected ? Color.white : ClientMktPalette.muted)
            .lineLimit(1)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(chip.selected ? ClientMktPalette.accent : ClientMktPalette.chipFill)
            .overlay(Capsule().stroke(chip.selected ? ClientMktPalette.violet : ClientMktPalette.chipBorder, lineWidth: 1))
            .clipShape(Capsule())
            .shadow(color: chip.selected ? ClientMktPalette.accent.opacity(0.4) : .clear, radius: 6, y: 2)
    }
}

struct ClientMktContextChips: View {
    let chips: [ClientMktChip]

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(Array(chips.enumerated()), id: \.offset) { _, chip in
                    ClientMktContextChip(chip: chip)
                }
            }
        }
    }
}

// MARK: - Card pieces

struct ClientMktCardHeader: View {
    let card: ClientMktCard
    var onViewAll: (() -> Void)?

    var body: some View {
        HStack(spacing: 8) {
            if let code = card.code {
                Text(code)
                    .font(v12Font(10, weight: .bold))
                    .foregroundStyle(ClientMktPalette.violet)
            }
            Text(card.title)
                .font(v12Font(16, weight: .bold))
                .foregroundStyle(ClientMktPalette.text)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let badge = card.badge {
                Text(badge)
                    .font(v12Font(12, weight: .bold))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(ClientMktPalette.rose)
                    .overlay(Capsule().stroke(ClientMktPalette.violet, lineWidth: 1))
                    .clipShape(Capsule())
            }
            if let onViewAll {
                Button(action: onViewAll) {
                    Text("View all ›")
                        .font(v12Font(12, weight: .bold))
                        .foregroundStyle(ClientMktPalette.viewAll)
                        .padding(.horizontal, 4)
                        .padding(.vertical, 2)
                }
                .buttonStyle(.plain)
            }
        }
    }
}

struct ClientMktStatChip: View {
    let stat: ClientMktStat
    let style: ClientMktCardStyle

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(stat.label)
                .font(v12Font(11, weight: .medium))
                .foregroundStyle(ClientMktPalette.tone(stat.labelTone))
                .opacity(style == .pulse ? 0.62 : 1)
                .lineLimit(1)
            Text(stat.value)
                .font(v12Font(18, weight: .bold))
                .foregroundStyle(ClientMktPalette.tone(stat.tone))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(style == .pulse ? ClientMktPalette.pulseInset : Color.black.opacity(0.28))
        .overlay(
            RoundedRectangle(cornerRadius: style == .pulse ? 14 : 12, style: .continuous)
                .stroke(Color.white.opacity(0.06), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: style == .pulse ? 14 : 12, style: .continuous))
    }
}

struct ClientMktStatsRow: View {
    let stats: [ClientMktStat]
    let style: ClientMktCardStyle

    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            ForEach(Array(stats.prefix(3).enumerated()), id: \.offset) { _, stat in
                ClientMktStatChip(stat: stat, style: style)
            }
        }
    }
}

struct ClientMktSeverityChip: View {
    let label: String
    let tone: ClientMktTone
    let style: ClientMktCardStyle

    var body: some View {
        let color = ClientMktPalette.tone(tone)
        Text(label)
            .font(v12Font(10, weight: style == .pulse ? .bold : .semibold))
            .foregroundStyle(color)
            .lineLimit(1)
            .padding(.horizontal, style == .pulse ? 9 : 8)
            .padding(.vertical, style == .pulse ? 4 : 3)
            .background(color.opacity(0.16))
            .overlay(Capsule().stroke(color.opacity(style == .pulse ? 0.45 : 0), lineWidth: 1))
            .clipShape(Capsule())
    }
}

struct ClientMktRowText: View {
    let row: ClientMktRow
    let style: ClientMktCardStyle

    var body: some View {
        VStack(alignment: .leading, spacing: style == .pulse ? 2 : 4) {
            Text(row.title)
                .font(v12Font(style == .pulse ? 13 : 11, weight: .medium))
                .foregroundStyle(ClientMktPalette.text)
                .lineLimit(1)
            if let subtitle = row.subtitle {
                Text(subtitle)
                    .font(v12Font(style == .pulse ? 11 : 18, weight: style == .pulse ? .regular : .bold))
                    .foregroundStyle(ClientMktPalette.muted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct ClientMktRowView: View {
    let row: ClientMktRow
    let style: ClientMktCardStyle
    var onEditActivity: ((String) -> Void)? = nil

    var body: some View {
        HStack(spacing: 10) {
            if style == .board {
                ClientMktRowText(row: row, style: style)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .background(Color.black.opacity(0.28))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.06), lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
            } else {
                ClientMktRowText(row: row, style: style)
            }
            if let trailing = row.trailing {
                Text(trailing)
                    .font(v12Font(13, weight: .bold))
                    .foregroundStyle(ClientMktPalette.tone(row.trailingTone))
                    .lineLimit(1)
            }
            if let chip = row.chip {
                ClientMktSeverityChip(label: chip, tone: row.tone, style: style)
            }
            if let activityId = row.activityId, let onEditActivity {
                Button("Edit") { onEditActivity(activityId) }
                    .font(v12Font(12, weight: .semibold))
                    .foregroundStyle(ClientMktPalette.accent)
                    .buttonStyle(.plain)
                    .accessibilityLabel("Edit \(row.title)")
            }
        }
        .padding(.leading, style == .pulse ? 14 : 12)
        .padding(.trailing, 10)
        .padding(.vertical, 10)
        .background(style == .pulse ? ClientMktPalette.pulseInset : Color.black.opacity(0.24))
        .overlay(alignment: .leading) {
            Rectangle().fill(ClientMktPalette.tone(row.tone)).frame(width: 3)
        }
        .clipShape(RoundedRectangle(cornerRadius: style == .pulse ? 12 : 10, style: .continuous))
    }
}

struct ClientMktFlatRow: View {
    let row: ClientMktRow

    var body: some View {
        HStack(spacing: 8) {
            ClientMktRowText(row: row, style: .pulse)
            if let trailing = row.trailing {
                Text(trailing)
                    .font(v12Font(13, weight: .bold))
                    .foregroundStyle(ClientMktPalette.tone(row.trailingTone))
                    .lineLimit(1)
            }
        }
        .padding(.vertical, 8)
        .overlay(alignment: .bottom) {
            Rectangle().fill(Color(hex: "#334155").opacity(0.6)).frame(height: 1)
        }
    }
}

struct ClientMktWhy: View {
    let text: String

    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            Text("Why").font(v12Font(11, weight: .bold))
            Text(text).font(v12Font(11)).frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundStyle(Color.white.opacity(0.5))
        .padding(.leading, 2)
        .padding(.top, 2)
    }
}

/// Target hero · health ring (Figma 5:29453): 92 pt ring, 8.28 pt stroke, track white 8%.
struct ClientMktRingHero: View {
    let ring: ClientMktRing

    var body: some View {
        HStack(spacing: 16) {
            ClientMktRingDial(ring: ring)
            VStack(alignment: .leading, spacing: 6) {
                Text("ACHIEVEMENT VS TARGET")
                    .font(v12Font(10, weight: .bold))
                    .tracking(0.6)
                    .foregroundStyle(ClientMktPalette.accent)
                Text(ring.line)
                    .font(v12Font(15, weight: .bold))
                    .foregroundStyle(.white)
                    .lineLimit(2)
                if let pace = ring.pace {
                    let tone = ClientMktPalette.tone(ring.paceTone)
                    Text(pace)
                        .font(v12Font(10, weight: .bold))
                        .foregroundStyle(tone)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(tone.opacity(0.16))
                        .clipShape(Capsule())
                }
            }
            Spacer(minLength: 0)
        }
        .padding(14)
        .background(ClientMktPalette.pulseInset)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(ClientMktPalette.accent.opacity(0.22), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }
}

struct ClientMktRingDial: View {
    let ring: ClientMktRing

    var body: some View {
        ZStack {
            Circle()
                .stroke(Color.white.opacity(0.08), lineWidth: 8.28)
                .padding(4.14)
            Circle()
                .trim(from: 0, to: CGFloat(min(max(ring.fraction, 0), 1)))
                .stroke(ClientMktPalette.accent, style: StrokeStyle(lineWidth: 8.28, lineCap: .butt))
                .rotationEffect(.degrees(-90))
                .padding(4.14)
                .shadow(color: ClientMktPalette.accent.opacity(0.5), radius: 6)
            VStack(spacing: 2) {
                Text(ring.percent)
                    .font(v12Font(22, weight: .heavy))
                    .foregroundStyle(.white)
                Text("of target")
                    .font(v12Font(10, weight: .medium))
                    .foregroundStyle(Color.white.opacity(0.55))
            }
        }
        .frame(width: 92, height: 92)
    }
}

// MARK: - Card

struct ClientMktCardView: View {
    let card: ClientMktCard
    var onViewAll: ((String) -> Void)? = nil
    var onEditActivity: ((String) -> Void)? = nil

    private var viewAllAction: (() -> Void)? {
        guard let id = card.viewAllWidget, let onViewAll, ClientMarketingHub.hasViewAll(id) else { return nil }
        return { onViewAll(id) }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ClientMktCardHeader(card: card, onViewAll: viewAllAction)
            if let ring = card.ring { ClientMktRingHero(ring: ring) }
            if !card.stats.isEmpty { ClientMktStatsRow(stats: card.stats, style: card.style) }
            ClientMktCardRows(card: card, onEditActivity: onEditActivity)
            if let why = card.why { ClientMktWhy(text: why) }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(card.style == .pulse ? ClientMktPalette.pulseCard : ClientMktPalette.boardCard)
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .stroke(ClientMktPalette.accent.opacity(0.28), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .shadow(color: Color.black.opacity(0.35), radius: 3, y: 2)
        .shadow(color: ClientMktPalette.accent.opacity(0.18), radius: 14, y: 8)
    }
}

struct ClientMktCardRows: View {
    let card: ClientMktCard
    var onEditActivity: ((String) -> Void)? = nil

    var body: some View {
        if !card.rows.isEmpty {
            VStack(spacing: card.flatRows ? 0 : 8) {
                ForEach(Array(card.rows.enumerated()), id: \.offset) { _, row in
                    if card.flatRows {
                        ClientMktFlatRow(row: row)
                    } else {
                        ClientMktRowView(row: row, style: card.style, onEditActivity: onEditActivity)
                    }
                }
            }
        }
    }
}

struct ClientMktCardList: View {
    let cards: [ClientMktCard]
    var onViewAll: ((String) -> Void)? = nil
    var onEditActivity: ((String) -> Void)? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            ForEach(cards) { card in
                ClientMktCardView(card: card, onViewAll: onViewAll, onEditActivity: onEditActivity)
            }
        }
    }
}

// MARK: - Summary (Active moment · Today · Memory)

struct ClientMktSummaryView: View {
    let summary: ClientMktSummary

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                Text(summary.label)
                    .font(v12Font(10, weight: .semibold))
                    .tracking(1.2)
                    .foregroundStyle(ClientMktPalette.accent)
                Text(summary.title)
                    .font(v12Font(summary.label == "ACTIVE MOMENT" ? 24 : 22, weight: .heavy))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            if !summary.chips.isEmpty { ClientMktSummaryChips(chips: summary.chips) }
            if !summary.kpis.isEmpty { ClientMktSummaryKpis(kpis: summary.kpis) }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(ClientMktPalette.boardCard)
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(ClientMktPalette.accent.opacity(0.45), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 20))
        .shadow(color: Color.black.opacity(0.35), radius: 12, y: 6)
        .shadow(color: ClientMktPalette.accent.opacity(0.18), radius: 14, y: 8)
    }
}

struct ClientMktSummaryChips: View {
    let chips: [ClientMktChip]

    var body: some View {
        HStack(spacing: 8) {
            ForEach(Array(chips.enumerated()), id: \.offset) { _, chip in
                let tone = chip.dot ? ClientMktPalette.green : ClientMktPalette.accent
                HStack(spacing: 6) {
                    if chip.dot { Circle().fill(tone).frame(width: 6, height: 6) }
                    Text(chip.label)
                        .font(v12Font(11, weight: .semibold))
                        .foregroundStyle(chip.dot ? tone : Color(hex: "#C4B5FD"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 4)
                .background(tone.opacity(0.16))
                .overlay(Capsule().stroke(tone.opacity(0.35), lineWidth: 1))
                .clipShape(Capsule())
            }
        }
    }
}

struct ClientMktSummaryKpis: View {
    let kpis: [ClientMktStat]

    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            ForEach(Array(kpis.prefix(3).enumerated()), id: \.offset) { _, kpi in
                VStack(alignment: .leading, spacing: 4) {
                    Text(kpi.label)
                        .font(v12Font(11, weight: .medium))
                        .foregroundStyle(Color.white.opacity(0.6))
                        .lineLimit(1)
                    Text(kpi.value)
                        .font(v12Font(18, weight: .bold))
                        .foregroundStyle(ClientMktPalette.text)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.black.opacity(0.28))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.white.opacity(0.06), lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
        }
    }
}

// MARK: - Pulse hero (Figma 5:29398)

struct ClientMktPulseHero: View {
    let label: String
    let tagline: String
    let stats: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label)
                .font(v12Font(11, weight: .bold))
                .foregroundStyle(ClientMktPalette.heroLabel)
                .lineLimit(1)
                .padding(.trailing, 48)
            Text(tagline)
                .font(v12Font(22, weight: .bold))
                .foregroundStyle(.white)
            if let stats {
                Text(stats)
                    .font(v12Font(12))
                    .foregroundStyle(BusinessTokens.Colors.marketingLabel)
            }
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            LinearGradient(
                stops: [
                    .init(color: BusinessTokens.Colors.marketingHeroStart, location: 0),
                    .init(color: BusinessTokens.Colors.marketingHeroEnd, location: 0.625),
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .overlay(alignment: .topTrailing) { ClientMktHeroIcon().padding(16) }
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .shadow(color: ClientMktPalette.accent.opacity(0.5), radius: 16, y: 12)
        .shadow(color: ClientMktPalette.violet.opacity(0.3), radius: 32, y: 24)
    }
}

struct ClientMktHeroIcon: View {
    var body: some View {
        Image("ClientMktHeroGlyph")
            .resizable()
            .frame(width: 20, height: 20)
            .frame(width: 40, height: 40)
            .background(Color(red: 18 / 255, green: 15 / 255, blue: 48 / 255).opacity(0.9))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(ClientMktPalette.accent, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .shadow(color: ClientMktPalette.accent.opacity(0.35), radius: 6, y: 4)
    }
}

// MARK: - Generate Business Story (Figma 5:30454)

struct ClientMarketingStoryButton: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 2) {
                Image("ClientMktStorySparkles")
                    .resizable()
                    .frame(width: 15, height: 15)
                Text("Generate Business Story")
                    .font(v12Font(15, weight: .heavy))
                    .foregroundStyle(ClientMktPalette.storyInk)
                Text("Eight pages from recorded activity")
                    .font(v12Font(11, weight: .medium))
                    .foregroundStyle(ClientMktPalette.storyInk.opacity(0.8))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 18)
            .padding(.vertical, 14)
            .background(ClientMktPalette.accent)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            .shadow(color: Color(hex: "#10B981").opacity(0.35), radius: 12, y: 8)
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Quick Adds hub (MKT-HUB-v5 · 5:31464)

struct ClientMktQuickAddHero: View {
    let tagline: String
    let meta: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("QUICK ADDS · v5")
                .font(v12Font(11, weight: .bold))
                .tracking(1.2)
                .foregroundStyle(ClientMktPalette.violet)
            Text("Quick Adds")
                .font(v12Font(28, weight: .bold))
                .foregroundStyle(.white)
            Text(tagline)
                .font(v12Font(16, weight: .bold))
                .foregroundStyle(ClientMktPalette.accent)
            if let meta {
                Text(meta)
                    .font(v12Font(12, weight: .medium))
                    .foregroundStyle(ClientMktPalette.muted)
                    .lineLimit(2)
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 24)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(ClientMktPalette.boardCard)
        .overlay(RoundedRectangle(cornerRadius: 24).stroke(ClientMktPalette.violet.opacity(0.25), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 24))
        .shadow(color: Color.black.opacity(0.6), radius: 12, y: 8)
        .shadow(color: Color(hex: "#06B6D4").opacity(0.18), radius: 20)
    }
}

struct ClientMktSearchField: View {
    @Binding var query: String

    var body: some View {
        HStack(spacing: 8) {
            Image("biz_qa_search")
                .renderingMode(.template)
                .resizable()
                .frame(width: 18, height: 18)
                .foregroundStyle(Color(hex: "#64748B"))
            TextField(
                "",
                text: $query,
                prompt: Text("Search actions...").foregroundColor(Color(hex: "#64748B"))
            )
            .font(v12Font(14, weight: .medium))
            .foregroundStyle(ClientMktPalette.text)
            .textFieldStyle(.plain)
        }
        .padding(.horizontal, 16)
        .frame(height: 48)
        .background(Color.white.opacity(0.04))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.white.opacity(0.1), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }
}

struct ClientMktQuickAddWhy: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Why these tiles save differently")
                .font(v12Font(13, weight: .bold))
                .foregroundStyle(ClientMktPalette.violet)
            ForEach(ClientMarketingFigmaModel.quickAddWhy, id: \.self) { line in
                Text(line)
                    .font(v12Font(12, weight: .medium))
                    .foregroundStyle(Color(hex: "#CBD5E1"))
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(ClientMktPalette.violet.opacity(0.08))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(ClientMktPalette.violet.opacity(0.4), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .shadow(color: Color(hex: "#06B6D4").opacity(0.25), radius: 12)
    }
}
