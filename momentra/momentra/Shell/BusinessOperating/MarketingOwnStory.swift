import SwiftUI

/// MKT Own Business campaign story (MKTO-STORY `5:42383` config … `5:43161` share).
/// Server `mode = marketing_own`. APK `StoryFlavor.MARKETING_OWN` + `OwnMarketingStoryTheme` parity.
enum MarketingOwnStory {
    static let noun = "campaign"
    /// P1–P8 chapter labels (server page titles for `marketing_own`).
    static let pages = [
        "The Business Moment",
        "A Business in Motion",
        "What the Business Earned",
        "Money Moving",
        "The Work Behind It",
        "The People Behind It",
        "What Carries Forward",
        "The Story So Far",
    ]
    static let configFigma = "5:42383"
    static let generatingFigma = "5:42453"
    static let chapterFigma = ["5:42486", "5:42545", "5:42630", "5:42700", "5:42766", "5:42848", "5:42936", "5:43034"]
    static let savedFigma = "5:43107"
    static let shareFigma = "5:43161"
    static let theme = OperatingSheetTheme.marketingOwnStory
    static let flavor = StoryFlavor.marketingOwn
}

/// Story v3 copy / period / chart flavor. `.default` reproduces the Trading / Distribution /
/// Client copy exactly; `.marketingOwn` is the Own campaign story.
struct StoryFlavor: Equatable {
    let key: String
    /// Thumb caption under the hero amount (`"\(heroCaption) · \(period)"`).
    let heroCaption: String
    /// Config subtitle; `{period}` is replaced with the period label.
    let readyLine: String
    let composingLine: String
    /// No-activity card body; `{period}` is replaced.
    let emptyBody: String
    let emptyRows: [String]
    let footer: String
    /// Share verb after the amount; nil keeps `amount — hero.label`.
    let shareVerb: String?
    /// Filter period chips by server `allowedPeriods` (Own only).
    let filterPeriods: Bool
    /// Render `chart.kind == RING` on story pages.
    let ringChart: Bool

    static let sinceBeginning = "SINCE_BEGINNING"

    static let periodChips: [(label: String, code: String)] = [
        ("This week", "THIS_WEEK"),
        ("This month", "THIS_MONTH"),
        ("Last month", "LAST_MONTH"),
        ("Quarter", "QUARTER"),
        ("Year", "YEAR"),
        ("Custom", "CUSTOM"),
    ]

    static let `default` = StoryFlavor(
        key: "default",
        heroCaption: "net sales",
        readyLine: "Your {period} story is ready to compose",
        composingLine: "Replaying stock & orders…",
        emptyBody: "We found no reconciled trades, invoices or payouts for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Trades", "Revenue", "Payouts"],
        footer: "Every page is built from recorded activity (M01–M18). Nothing is estimated.",
        shareVerb: nil,
        filterPeriods: false,
        ringChart: false
    )

    static let marketingOwn = StoryFlavor(
        key: "marketing_own",
        heroCaption: "invested · own campaigns",
        readyLine: "Your own-campaign story is ready to compose",
        composingLine: "Replaying campaigns & deliverables…",
        emptyBody: "We found no recorded spend or results for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Spend", "Enquiries", "Vendor bills"],
        footer: "Every page is built from recorded spend, deliverables and observed results. Attributed sales are observed, never booked. Nothing is estimated.",
        shareVerb: "invested",
        filterPeriods: true,
        ringChart: true
    )

    var isOwn: Bool { key == StoryFlavor.marketingOwn.key }

    func ready(_ periodLabel: String) -> String { readyLine.replacingOccurrences(of: "{period}", with: periodLabel) }
    func empty(_ periodLabel: String) -> String { emptyBody.replacingOccurrences(of: "{period}", with: periodLabel) }

    /// `{name} · {period} · 8 slides\n₹X invested\nRecorded activity only.` on Own.
    func shareText(name: String, periodLabel: String, amount: String?, heroLabel: String?) -> String {
        if let verb = shareVerb {
            let line = amount.map { "\($0) \(verb)" } ?? "Business Story"
            return "\(name) · \(periodLabel) · 8 slides\n\(line)\nRecorded activity only."
        }
        return "\(name) · \(periodLabel) · 8 slides\n\(amount ?? "Business Story") — \(heroLabel ?? "Story")\nRecorded activity only."
    }

    /// Visible period chips. Own intersects with server `allowedPeriods` (never SINCE_BEGINNING);
    /// an empty / unknown server list keeps every local chip.
    func periods(_ all: [(label: String, code: String)], allowed: [String]?) -> [(label: String, code: String)] {
        guard filterPeriods else { return all }
        let base = all.filter { $0.code.uppercased() != StoryFlavor.sinceBeginning }
        let allow = Set((allowed ?? []).map { $0.trimmingCharacters(in: .whitespaces).uppercased() }.filter { $0 != StoryFlavor.sinceBeginning })
        guard !allow.isEmpty else { return base }
        let kept = base.filter { allow.contains($0.code.uppercased()) }
        return kept.isEmpty ? base : kept
    }

    static func == (lhs: StoryFlavor, rhs: StoryFlavor) -> Bool { lhs.key == rhs.key }
}

/// Server story page chart — today only `kind = RING` (Own P3 budget used).
struct StoryRingChart: Decodable, Equatable {
    var kind: String?
    var value: Double?
    var max: Double?
    var unit: String?
    var label: String?
    var caption: String?
}

/// Pure ring model: `value / max` clamped 0…1, rounded percent (or "—" when nil), label + caption.
struct StoryRingChartModel: Equatable {
    let fraction: Double?
    let center: String
    let label: String?
    let caption: String?

    static func from(_ chart: StoryRingChart?) -> StoryRingChartModel? {
        guard let chart, (chart.kind ?? "").uppercased() == "RING" else { return nil }
        let maxV = (chart.max ?? 0) > 0 ? chart.max! : 100
        guard let v = chart.value else {
            return StoryRingChartModel(fraction: nil, center: "—", label: nonBlank(chart.label), caption: nonBlank(chart.caption))
        }
        let fraction = Swift.min(Swift.max(v / maxV, 0), 1)
        let center: String
        if chart.unit == nil || chart.unit?.uppercased() == "PERCENT" {
            center = "\(Int((v / maxV * 100).rounded()))%"
        } else {
            center = "\(Int(v.rounded()))"
        }
        return StoryRingChartModel(fraction: fraction, center: center, label: nonBlank(chart.label), caption: nonBlank(chart.caption))
    }

    private static func nonBlank(_ s: String?) -> String? {
        guard let t = s?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
        return t
    }
}

/// Ring chart drawn on Own P3 ("of ₹X budget used").
struct StoryRingChartView: View {
    let model: StoryRingChartModel
    let accent: Color

    var body: some View {
        HStack(spacing: 16) {
            ZStack {
                Circle().stroke(Color.white.opacity(0.10), lineWidth: 12)
                if let f = model.fraction {
                    Circle()
                        .trim(from: 0, to: f)
                        .stroke(accent, style: StrokeStyle(lineWidth: 12, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                }
                Text(model.center)
                    .font(.system(size: 24, weight: .bold))
                    .foregroundStyle(TradingStoryColors.ink)
            }
            .frame(width: 112, height: 112)
            VStack(alignment: .leading, spacing: 4) {
                if let label = model.label {
                    Text(label).font(.system(size: 15, weight: .semibold)).foregroundStyle(TradingStoryColors.ink)
                }
                if let caption = model.caption {
                    Text(caption).font(.system(size: 13)).foregroundStyle(TradingStoryColors.muted)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.top, 6)
        .accessibilityIdentifier("story-ring-chart")
    }
}
