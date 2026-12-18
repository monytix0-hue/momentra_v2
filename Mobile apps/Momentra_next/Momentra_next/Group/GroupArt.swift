import SwiftUI

enum GroupArt {
    static let tone: [Color] = [
        Color(hex: 0xC8B5FF), Color(hex: 0x8BD9F2), Color(hex: 0xF7B7D2),
        Color(hex: 0xFFC488), Color(hex: 0x8DE6C0), Color(hex: 0xF8D3A1),
    ]

    static func catalogue(_ key: String) -> String {
        switch key.lowercased() {
        case "expense", "expenses", "money", "contribute", "contribution", "wallet", "travel wallet", "fund", "group fund": return "ic_cat_semantic_wallet"
        case "settle", "settle up", "settlement", "balances": return "ic_cat_semantic_exchange"
        case "budget", "poll", "polls": return "ic_cat_semantic_pie"
        case "itinerary", "plan", "activity", "schedule", "task", "tasks": return "ic_cat_semantic_calendar"
        case "booking", "bookings", "document", "tickets", "ticket / document": return "ic_cat_semantic_report"
        case "transport", "car", "road trip": return "ic_cat_semantic_car"
        case "packing", "brief": return "ic_cat_semantic_brief"
        case "place", "save place", "adventure", "pilgrimage", "mountain", "domestic": return "ic_cat_semantic_mountain"
        case "people", "traveller", "participant", "family", "solo", "attendance": return "ic_cat_semantic_people"
        case "heart", "friends", "couple", "update", "updates": return "ic_cat_semantic_heart"
        case "memory", "memories", "milestone", "capture": return "ic_cat_navigation_camera"
        case "qr", "invite", "invite / qr": return "ic_cat_navigation_qr"
        case "flight", "international", "plane": return "ic_cat_semantic_plane"
        case "hotel", "stay", "bed": return "ic_cat_semantic_bed"
        case "custom", "spark": return "ic_cat_semantic_star"
        case "lock", "private", "my budget": return "ic_cat_semantic_key"
        case "history", "reminders": return "ic_cat_semantic_clock"
        case "food": return "ic_cat_semantic_utensils"
        case "train": return "ic_cat_semantic_train"
        case "bus": return "ic_cat_semantic_bus"
        case "emergency", "shield": return "ic_cat_semantic_shield"
        case "search", "directory", "trip directory": return "ic_cat_semantic_target"
        case "inbox", "travel inbox": return "ic_cat_semantic_inbox"
        case "add": return "ic_cat_navigation_add"
        default: return "ic_cat_semantic_tag"
        }
    }

    static func familyScene(_ family: String) -> String {
        switch family {
        case "Money": return "money"
        case "Plan together": return "travel"
        case "People": return "heart"
        default: return "book"
        }
    }

    static func familyTone(_ index: Int) -> Color {
        switch index {
        case 0: return Color(hex: 0xC8B5FF)
        case 1: return Color(hex: 0x8BD9F2)
        case 2: return Color(hex: 0xF7B7D2)
        default: return Color(hex: 0xFFC488)
        }
    }

    static func coverArt(_ cover: String) -> String {
        switch cover.lowercased() {
        case "city": return "living"
        case "people", "together": return "people"
        default: return "trip"
        }
    }
}

struct GroupHeroArt: View {
    let kind: String
    var size: CGFloat = 108
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var up = false
    var body: some View {
        GlobalV11Art(kind: kind, size: size)
            .offset(y: reduce ? 0 : (up ? -6 : 0))
            .onAppear {
                guard !reduce else { return }
                withAnimation(.easeInOut(duration: 2).repeatForever(autoreverses: true)) { up = true }
            }
    }
}

struct GroupDestinationScene: View {
    var variant: Int = 23
    var body: some View {
        Canvas { ctx, size in
            let sx = size.width / 380
            let sy = size.height / 210
            func x(_ v: CGFloat) -> CGFloat { v * sx }
            func y(_ v: CGFloat) -> CGFloat { v * sy }
            ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .linearGradient(
                Gradient(colors: [Color(hex: 0x1B5870), Color(hex: 0x5CA6A0)]),
                startPoint: .zero,
                endPoint: CGPoint(x: size.width, y: size.height)
            ))
            ctx.fill(Path(ellipseIn: CGRect(x: x(299) - 27 * sx, y: y(49) - 27 * sx, width: 54 * sx, height: 54 * sx)), with: .color(Color(hex: 0xF5C78D)))
            var hills = Path()
            hills.move(to: CGPoint(x: x(112), y: y(145)))
            hills.addLine(to: CGPoint(x: x(202), y: y(51)))
            hills.addLine(to: CGPoint(x: x(258), y: y(131)))
            hills.addLine(to: CGPoint(x: x(295), y: y(91)))
            hills.addLine(to: CGPoint(x: x(382), y: y(169)))
            hills.addLine(to: CGPoint(x: x(382), y: y(207)))
            hills.addLine(to: CGPoint(x: x(112), y: y(207)))
            hills.closeSubpath()
            ctx.fill(hills, with: .color(Color(hex: 0x6AB5A8)))
            var water = Path()
            water.move(to: CGPoint(x: x(111), y: y(179)))
            water.addQuadCurve(to: CGPoint(x: x(199), y: y(179)), control: CGPoint(x: x(153), y: y(163)))
            water.addQuadCurve(to: CGPoint(x: x(286), y: y(179)), control: CGPoint(x: x(242), y: y(195)))
            water.addQuadCurve(to: CGPoint(x: x(379), y: y(175)), control: CGPoint(x: x(332), y: y(163)))
            water.addLine(to: CGPoint(x: x(379), y: y(210)))
            water.addLine(to: CGPoint(x: x(110), y: y(210)))
            water.closeSubpath()
            ctx.fill(water, with: .color(Color(hex: 0x257B86)))
            var palm = Path()
            palm.move(to: CGPoint(x: x(278), y: y(165)))
            palm.addLine(to: CGPoint(x: x(278), y: y(110)))
            ctx.stroke(palm, with: .color(Color(hex: 0x163D46)), style: StrokeStyle(lineWidth: 5 * sx, lineCap: .round))
            if variant % 2 == 0 {
                ctx.fill(Path(ellipseIn: CGRect(x: x(64 + CGFloat(variant % 40)) - 6 * sx, y: y(36) - 6 * sx, width: 12 * sx, height: 12 * sx)), with: .color(Color.white.opacity(0.4)))
            }
        }
    }
}

struct GroupSplitArt: View {
    let kind: String
    var tint: Color = MomentraTokens.group
    var body: some View {
        Canvas { ctx, size in
            let w = size.width
            let h = size.height
            let stroke = StrokeStyle(lineWidth: w * 0.075, lineCap: .round, lineJoin: .round)
            switch kind {
            case "Exact":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.18, y: h * 0.12, width: w * 0.64, height: h * 0.76), cornerRadius: w * 0.08), with: .color(tint), style: stroke)
            case "Percentage":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.18, y: h * 0.18, width: w * 0.24, height: h * 0.24)), with: .color(tint), style: stroke)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.58, y: h * 0.58, width: w * 0.24, height: h * 0.24)), with: .color(tint), style: stroke)
            case "Shares":
                ctx.fill(Path(roundedRect: CGRect(x: w * 0.12, y: h * 0.62, width: w * 0.16, height: h * 0.26), cornerRadius: w * 0.04), with: .color(tint))
                ctx.fill(Path(roundedRect: CGRect(x: w * 0.42, y: h * 0.38, width: w * 0.16, height: h * 0.50), cornerRadius: w * 0.04), with: .color(tint))
                ctx.fill(Path(roundedRect: CGRect(x: w * 0.72, y: h * 0.12, width: w * 0.16, height: h * 0.76), cornerRadius: w * 0.04), with: .color(tint))
            default:
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.12, y: h * 0.22, width: w * 0.32, height: h * 0.56), cornerRadius: w * 0.08), with: .color(tint), style: stroke)
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.56, y: h * 0.22, width: w * 0.32, height: h * 0.56), cornerRadius: w * 0.08), with: .color(tint), style: stroke)
            }
        }
    }
}

struct GroupQrArt: View {
    let code: String
    var body: some View {
        Canvas { ctx, size in
            let n = 21
            let cell = min(size.width, size.height) / CGFloat(n)
            ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.white))
            for y in 0..<n {
                for x in 0..<n {
                    if dark(x, y, n) {
                        ctx.fill(Path(CGRect(x: CGFloat(x) * cell, y: CGFloat(y) * cell, width: cell, height: cell)), with: .color(Color(hex: 0x111111)))
                    }
                }
            }
        }
    }

    private func dark(_ x: Int, _ y: Int, _ n: Int) -> Bool {
        let seed = code.hashValue ^ (x * 31 + y * 17)
        let finder = (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
        if finder {
            let lx = x >= n - 7 ? x - (n - 7) : x
            let ly = y >= n - 7 ? y - (n - 7) : y
            return lx == 0 || ly == 0 || lx == 6 || ly == 6 || ((2...4).contains(lx) && (2...4).contains(ly))
        }
        return seed & 1 == 0
    }
}

struct GroupCatalogueIcon: View {
    let key: String
    var tint: Color = MomentraTokens.group
    var size: CGFloat = 22
    var body: some View {
        PersonalCatalogueIcon(name: GroupArt.catalogue(key), tint: tint, size: size)
    }
}
