import SwiftUI

struct GlobalV11Art: View {
    let kind: String
    var size: CGFloat = 132

    var body: some View {
        Canvas { ctx, canvas in
            let w = canvas.width
            let h = canvas.height
            let glow = Color(hex: 0xB99469, alpha: 0.17)
            ctx.fill(Path(ellipseIn: CGRect(x: w * 0.14, y: h * 0.14, width: w * 0.72, height: h * 0.72)), with: .color(glow))
            ctx.fill(Path(ellipseIn: CGRect(x: w * 0.86, y: h * 0.11, width: w * 0.04, height: h * 0.04)), with: .color(Color(hex: 0xFFE3AE)))
            ctx.fill(Path(ellipseIn: CGRect(x: w * 0.08, y: h * 0.79, width: w * 0.056, height: h * 0.056)), with: .color(Color(hex: 0x8DE6C0)))
            switch kind {
            case "money": drawMoney(ctx, w, h)
            case "plan": drawPlan(ctx, w, h)
            case "people": drawPeople(ctx, w, h)
            case "memory": drawMemory(ctx, w, h)
            case "trip": drawTrip(ctx, w, h)
            case "living": drawLiving(ctx, w, h)
            case "purchase": drawPurchase(ctx, w, h)
            case "party": drawParty(ctx, w, h)
            case "food": drawFood(ctx, w, h)
            case "music": drawMusic(ctx, w, h)
            case "venue": drawVenue(ctx, w, h)
            case "invite": drawInvite(ctx, w, h)
            case "games": drawGames(ctx, w, h)
            case "wedding": drawWedding(ctx, w, h)
            case "goal": drawGoal(ctx, w, h)
            case "secure", "lock": drawSecure(ctx, w, h)
            case "network", "wifi": drawNetwork(ctx, w, h)
            case "search": drawSearch(ctx, w, h)
            case "check": drawCheck(ctx, w, h)
            case "document": drawDocument(ctx, w, h)
            case "clock", "refresh": drawClock(ctx, w, h)
            case "bell": drawBell(ctx, w, h)
            default: drawPeople(ctx, w, h)
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }

    private func rr(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat) -> Path {
        Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: r)
    }

    private func drawPeople(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.23, y: h * 0.17, width: w * 0.24, height: h * 0.24)), with: .color(Color(hex: 0xFFCC9E)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.55, y: h * 0.16, width: w * 0.22, height: h * 0.22)), with: .color(Color(hex: 0xFFE3B6)))
        var left = Path()
        left.move(to: CGPoint(x: w * 0.11, y: h * 0.83))
        left.addCurve(to: CGPoint(x: w * 0.58, y: h * 0.83), control1: CGPoint(x: w * 0.11, y: h * 0.52), control2: CGPoint(x: w * 0.58, y: h * 0.50))
        left.closeSubpath()
        ctx.fill(left, with: .color(Color(hex: 0x8DE6C0)))
        var right = Path()
        right.move(to: CGPoint(x: w * 0.49, y: h * 0.83))
        right.addCurve(to: CGPoint(x: w * 0.91, y: h * 0.83), control1: CGPoint(x: w * 0.49, y: h * 0.55), control2: CGPoint(x: w * 0.91, y: h * 0.54))
        right.closeSubpath()
        ctx.fill(right, with: .color(Color(hex: 0xF5A623)))
        var hairL = Path()
        hairL.addArc(center: CGPoint(x: w * 0.33, y: h * 0.18), radius: w * 0.11, startAngle: .degrees(200), endAngle: .degrees(340), clockwise: false)
        ctx.stroke(hairL, with: .color(Color(hex: 0x263C50)), style: StrokeStyle(lineWidth: w * 0.045, lineCap: .round))
        var hairR = Path()
        hairR.addArc(center: CGPoint(x: w * 0.65, y: h * 0.16), radius: w * 0.09, startAngle: .degrees(200), endAngle: .degrees(340), clockwise: false)
        ctx.stroke(hairR, with: .color(Color(hex: 0x263C50)), style: StrokeStyle(lineWidth: w * 0.045, lineCap: .round))
    }

    private func drawMoney(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.17, h * 0.24, w * 0.68, h * 0.51, 18), with: .color(Color(hex: 0x8DE6C0)))
        ctx.fill(Path(CGRect(x: w * 0.18, y: h * 0.33, width: w * 0.67, height: h * 0.08)), with: .color(Color(hex: 0x234D48)))
        ctx.fill(rr(w * 0.59, h * 0.51, w * 0.29, h * 0.19, 10), with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.65, y: h * 0.57, width: w * 0.06, height: h * 0.06)), with: .color(Color(hex: 0x3D5447)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.21, y: h * 0.05, width: w * 0.20, height: h * 0.20)), with: .color(Color(hex: 0xF8D3A1)))
    }

    private func drawPlan(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.23, h * 0.13, w * 0.55, h * 0.78, 16), with: .color(Color(hex: 0xFFE3B6)))
        ctx.fill(rr(w * 0.34, h * 0.07, w * 0.32, h * 0.16, 10), with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawMemory(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.17, h * 0.20, w * 0.65, h * 0.66, 16), with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(rr(w * 0.22, h * 0.26, w * 0.65, h * 0.65, 14), with: .color(Color(hex: 0xFFE3B6)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.62, y: h * 0.34, width: w * 0.14, height: h * 0.14)), with: .color(Color(hex: 0xF8D3A1)))
        var hill = Path()
        hill.move(to: CGPoint(x: w * 0.26, y: h * 0.83))
        hill.addLine(to: CGPoint(x: w * 0.44, y: h * 0.48))
        hill.addLine(to: CGPoint(x: w * 0.62, y: h * 0.72))
        hill.addLine(to: CGPoint(x: w * 0.71, y: h * 0.54))
        hill.addLine(to: CGPoint(x: w * 0.83, y: h * 0.83))
        hill.closeSubpath()
        ctx.fill(hill, with: .color(Color(hex: 0x5BA78E)))
    }

    private func drawTrip(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.64, y: h * 0.11, width: w * 0.22, height: h * 0.22)), with: .color(Color(hex: 0xFFCC9E)))
        var m = Path()
        m.move(to: CGPoint(x: w * 0.07, y: h * 0.78))
        m.addLine(to: CGPoint(x: w * 0.34, y: h * 0.26))
        m.addLine(to: CGPoint(x: w * 0.56, y: h * 0.68))
        m.addLine(to: CGPoint(x: w * 0.71, y: h * 0.41))
        m.addLine(to: CGPoint(x: w * 0.98, y: h * 0.78))
        m.closeSubpath()
        ctx.fill(m, with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawLiving(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        var roof = Path()
        roof.move(to: CGPoint(x: w * 0.11, y: h * 0.47))
        roof.addLine(to: CGPoint(x: w * 0.50, y: h * 0.08))
        roof.addLine(to: CGPoint(x: w * 0.89, y: h * 0.47))
        ctx.stroke(roof, with: .color(Color(hex: 0xB97447)), style: StrokeStyle(lineWidth: w * 0.08, lineCap: .round))
        ctx.fill(rr(w * 0.22, h * 0.41, w * 0.56, h * 0.51, 10), with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(rr(w * 0.44, h * 0.61, w * 0.17, h * 0.31, 6), with: .color(Color(hex: 0x65452E)))
        ctx.fill(rr(w * 0.28, h * 0.52, w * 0.12, h * 0.16, 4), with: .color(Color(hex: 0x8DE6C0)))
        ctx.fill(rr(w * 0.62, h * 0.52, w * 0.11, h * 0.16, 4), with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawPurchase(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.18, h * 0.36, w * 0.67, h * 0.53, 12), with: .color(Color(hex: 0x8DE6C0)))
        ctx.fill(rr(w * 0.14, h * 0.27, w * 0.74, h * 0.19, 10), with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(Path(CGRect(x: w * 0.47, y: h * 0.27, width: w * 0.10, height: h * 0.62)), with: .color(Color(hex: 0xBA7837)))
    }

    private func drawParty(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.18, h * 0.66, w * 0.74, h * 0.22, 12), with: .color(Color(hex: 0xC87938)))
        ctx.fill(Path(CGRect(x: w * 0.31, y: h * 0.54, width: w * 0.41, height: h * 0.12)), with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(rr(w * 0.35, h * 0.41, w * 0.32, h * 0.17, 10), with: .color(Color(hex: 0xFFE3B6)))
    }

    private func drawFood(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.11, y: h * 0.73, width: w * 0.81, height: h * 0.17)), with: .color(Color(hex: 0x7D6BB4, alpha: 0.4)))
        var lid = Path()
        lid.move(to: CGPoint(x: w * 0.16, y: h * 0.67))
        lid.addQuadCurve(to: CGPoint(x: w * 0.86, y: h * 0.67), control: CGPoint(x: w * 0.51, y: h * 0.12))
        lid.closeSubpath()
        ctx.fill(lid, with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(rr(w * 0.09, h * 0.67, w * 0.86, h * 0.09, 8), with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawMusic(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.14, h * 0.28, w * 0.41, h * 0.64, 14), with: .color(Color(hex: 0xE89B59)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.20, y: h * 0.53, width: w * 0.28, height: h * 0.28)), with: .color(Color(hex: 0x473B75)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.28, y: h * 0.61, width: w * 0.12, height: h * 0.12)), with: .color(Color(hex: 0xFFE3B6)))
    }

    private func drawVenue(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        var roof = Path()
        roof.move(to: CGPoint(x: w * 0.09, y: h * 0.40))
        roof.addLine(to: CGPoint(x: w * 0.50, y: h * 0.07))
        roof.addLine(to: CGPoint(x: w * 0.91, y: h * 0.40))
        roof.closeSubpath()
        ctx.fill(roof, with: .color(Color(hex: 0xE89B59)))
        ctx.fill(rr(w * 0.16, h * 0.47, w * 0.67, h * 0.42, 8), with: .color(Color(hex: 0xFFE3B6)))
    }

    private func drawInvite(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.16, h * 0.28, w * 0.71, h * 0.60, 16), with: .color(Color(hex: 0xE8903A)))
        ctx.fill(rr(w * 0.29, h * 0.10, w * 0.49, h * 0.59, 10), with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.45, y: h * 0.60, width: w * 0.14, height: h * 0.14)), with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawGames(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(rr(w * 0.13, h * 0.34, w * 0.75, h * 0.46, 28), with: .color(Color(hex: 0xF5AE49)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.23, y: h * 0.45, width: w * 0.22, height: h * 0.22)), with: .color(Color(hex: 0xFFE3B6)))
    }

    private func drawWedding(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.20, y: h * 0.34, width: w * 0.36, height: h * 0.36)), with: .color(Color(hex: 0xF8D3A1)), style: StrokeStyle(lineWidth: w * 0.08))
        ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.47, y: h * 0.42, width: w * 0.36, height: h * 0.36)), with: .color(Color(hex: 0xF5A623)), style: StrokeStyle(lineWidth: w * 0.08))
    }

    private func drawGoal(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.18, y: h * 0.23, width: w * 0.62, height: h * 0.62)), with: .color(Color(hex: 0xF5AE49)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.27, y: h * 0.32, width: w * 0.44, height: h * 0.44)), with: .color(Color(hex: 0xFFE3B6)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.35, y: h * 0.40, width: w * 0.28, height: h * 0.28)), with: .color(Color(hex: 0x8DE6C0)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.43, y: h * 0.48, width: w * 0.12, height: h * 0.12)), with: .color(Color(hex: 0xF8D3A1)))
    }

    private func drawSecure(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        var shield = Path()
        shield.move(to: CGPoint(x: w * 0.50, y: h * 0.12))
        shield.addLine(to: CGPoint(x: w * 0.80, y: h * 0.27))
        shield.addLine(to: CGPoint(x: w * 0.80, y: h * 0.58))
        shield.addQuadCurve(to: CGPoint(x: w * 0.50, y: h * 0.93), control: CGPoint(x: w * 0.73, y: h * 0.81))
        shield.addQuadCurve(to: CGPoint(x: w * 0.20, y: h * 0.58), control: CGPoint(x: w * 0.27, y: h * 0.81))
        shield.addLine(to: CGPoint(x: w * 0.20, y: h * 0.27))
        shield.closeSubpath()
        ctx.fill(shield, with: .color(Color(hex: 0xF5A623)))
        ctx.fill(rr(w * 0.34, h * 0.44, w * 0.31, h * 0.31, 10), with: .color(Color(hex: 0x8DE6C0)))
        var shackle = Path()
        shackle.addArc(center: CGPoint(x: w * 0.50, y: h * 0.39), radius: w * 0.09, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: false)
        ctx.stroke(shackle, with: .color(Color(hex: 0xF8D3A1)), style: StrokeStyle(lineWidth: w * 0.05, lineCap: .round))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.472, y: h * 0.532, width: w * 0.056, height: h * 0.056)), with: .color(Color(hex: 0x263C50)))
        var stem = Path()
        stem.move(to: CGPoint(x: w * 0.50, y: h * 0.58))
        stem.addLine(to: CGPoint(x: w * 0.50, y: h * 0.66))
        ctx.stroke(stem, with: .color(Color(hex: 0x263C50)), style: StrokeStyle(lineWidth: w * 0.025, lineCap: .round))
    }

    private func drawNetwork(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        var a1 = Path()
        a1.addArc(center: CGPoint(x: w * 0.50, y: h * 0.46), radius: w * 0.36, startAngle: .degrees(200), endAngle: .degrees(340), clockwise: false)
        ctx.stroke(a1, with: .color(Color(hex: 0xF5AE49)), style: StrokeStyle(lineWidth: w * 0.07, lineCap: .round))
        var a2 = Path()
        a2.addArc(center: CGPoint(x: w * 0.50, y: h * 0.52), radius: w * 0.25, startAngle: .degrees(210), endAngle: .degrees(330), clockwise: false)
        ctx.stroke(a2, with: .color(Color(hex: 0xF5AE49)), style: StrokeStyle(lineWidth: w * 0.07, lineCap: .round))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.45, y: h * 0.74, width: w * 0.10, height: h * 0.10)), with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawSearch(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.20, y: h * 0.21, width: w * 0.42, height: h * 0.42)), with: .color(Color(hex: 0xFFE3B6)))
        ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.20, y: h * 0.21, width: w * 0.42, height: h * 0.42)), with: .color(Color(hex: 0xF5A623)), style: StrokeStyle(lineWidth: w * 0.06))
        var line = Path()
        line.move(to: CGPoint(x: w * 0.57, y: h * 0.63))
        line.addLine(to: CGPoint(x: w * 0.78, y: h * 0.88))
        ctx.stroke(line, with: .color(Color(hex: 0x8DE6C0)), style: StrokeStyle(lineWidth: w * 0.10, lineCap: .round))
    }

    private func drawCheck(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.21, y: h * 0.21, width: w * 0.58, height: h * 0.58)), with: .color(Color(hex: 0x8DE6C0)))
        var tick = Path()
        tick.move(to: CGPoint(x: w * 0.34, y: h * 0.50))
        tick.addLine(to: CGPoint(x: w * 0.45, y: h * 0.64))
        tick.addLine(to: CGPoint(x: w * 0.66, y: h * 0.34))
        ctx.stroke(tick, with: .color(Color(hex: 0x27594F)), style: StrokeStyle(lineWidth: w * 0.07, lineCap: .round))
    }

    private func drawDocument(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        var page = Path()
        page.move(to: CGPoint(x: w * 0.27, y: h * 0.10))
        page.addLine(to: CGPoint(x: w * 0.60, y: h * 0.10))
        page.addLine(to: CGPoint(x: w * 0.76, y: h * 0.29))
        page.addLine(to: CGPoint(x: w * 0.76, y: h * 0.90))
        page.addLine(to: CGPoint(x: w * 0.27, y: h * 0.90))
        page.closeSubpath()
        ctx.fill(page, with: .color(Color(hex: 0xFFE3B6)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.65, y: h * 0.67, width: w * 0.22, height: h * 0.22)), with: .color(Color(hex: 0x8DE6C0)))
    }

    private func drawClock(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.19, y: h * 0.19, width: w * 0.62, height: h * 0.62)), with: .color(Color(hex: 0xF5A623)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.26, y: h * 0.26, width: w * 0.48, height: h * 0.48)), with: .color(Color(hex: 0xFFE3B6)))
        var hands = Path()
        hands.move(to: CGPoint(x: w * 0.50, y: h * 0.30))
        hands.addLine(to: CGPoint(x: w * 0.50, y: h * 0.52))
        hands.addLine(to: CGPoint(x: w * 0.62, y: h * 0.59))
        ctx.stroke(hands, with: .color(Color(hex: 0x65452E)), style: StrokeStyle(lineWidth: w * 0.04, lineCap: .round))
    }

    private func drawBell(_ ctx: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        var bell = Path()
        bell.move(to: CGPoint(x: w * 0.31, y: h * 0.32))
        bell.addQuadCurve(to: CGPoint(x: w * 0.69, y: h * 0.32), control: CGPoint(x: w * 0.50, y: h * 0.04))
        bell.addLine(to: CGPoint(x: w * 0.69, y: h * 0.57))
        bell.addLine(to: CGPoint(x: w * 0.79, y: h * 0.71))
        bell.addLine(to: CGPoint(x: w * 0.21, y: h * 0.71))
        bell.addLine(to: CGPoint(x: w * 0.31, y: h * 0.57))
        bell.closeSubpath()
        ctx.fill(bell, with: .color(Color(hex: 0xF8D3A1)))
        ctx.fill(Path(ellipseIn: CGRect(x: w * 0.41, y: h * 0.75, width: w * 0.19, height: h * 0.16)), with: .color(Color(hex: 0xF5A623)))
    }
}
