import SwiftUI

func v11IconForTitle(_ title: String, toggle: Bool = false) -> String {
    let t = title.lowercased()
    if t.contains("profile") { return "profile" }
    if t.contains("language") || t.contains("region") { return "globe" }
    if t.contains("appearance") || t.contains("contrast") { return "moon" }
    if t.contains("privacy & security") || t.contains("biometric") { return "shield" }
    if t.contains("notification") || t.contains("reminder") || t.contains("announcement") || t.contains("alert") { return "bell" }
    if t.contains("connected") { return "link" }
    if t.contains("data") || t.contains("export") || t.contains("terms") || t.contains("privacy notice") { return "document" }
    if t.contains("context") || t.contains("workspace") { return "settings" }
    if t.contains("help") || (t.contains("support") && !t.contains("contact")) { return "help" }
    if t.contains("welcome") || t.contains("onboarding") { return "profile" }
    if t.contains("group empty") || t.contains("how group") || t.contains("invite people") { return "people" }
    if t.contains("app states") { return "bell" }
    if t.contains("sign out") { return "logout" }
    if t.contains("discard") || t.contains("delete") { return "trash" }
    if t.contains("undo") { return "check" }
    if t.contains("plan") { return "plan" }
    if t.contains("budget") || t.contains("money") { return "money" }
    if t.contains("hide balances") { return "eye" }
    if t.contains("pin") || t.contains("password") || t.contains("locked") { return "lock" }
    if t.contains("larger text") { return "text" }
    if t.contains("motion") || t.contains("quiet") || t.contains("session") { return "clock" }
    if t.contains("analytics") { return "chart" }
    if t.contains("troubleshooting") { return "wifi" }
    if t.contains("contact") { return "mail" }
    if t.contains("calendar") { return "calendar" }
    if t.contains("gmail") || t.contains("mail") { return "mail" }
    if t.contains("fitness") { return "heart" }
    if t.contains("payment") { return "money" }
    return toggle ? "settings" : "info"
}

func v11ButtonIcon(_ label: String) -> String? {
    if label.hasPrefix("Create a Group") || label.hasPrefix("Add ") { return "add" }
    if label.contains("QR") || label == "Preview invitation" { return "qr" }
    return nil
}

struct GlobalV11Glyph: View {
    let kind: String
    var color: Color = GlobalV11Tokens.iconShellInk
    var size: CGFloat = 20

    var body: some View {
        Canvas { ctx, canvas in
            let w = canvas.width
            let h = canvas.height
            let stroke = StrokeStyle(lineWidth: w * 0.09, lineCap: .round, lineJoin: .round)
            func line(_ x1: CGFloat, _ y1: CGFloat, _ x2: CGFloat, _ y2: CGFloat) {
                var p = Path()
                p.move(to: CGPoint(x: w * x1, y: h * y1))
                p.addLine(to: CGPoint(x: w * x2, y: h * y2))
                ctx.stroke(p, with: .color(color), style: stroke)
            }
            switch kind {
            case "profile":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.34, y: h * 0.18, width: w * 0.32, height: h * 0.32)), with: .color(color), style: stroke)
                var shoulders = Path()
                shoulders.addArc(center: CGPoint(x: w * 0.50, y: h * 0.78), radius: w * 0.28, startAngle: .degrees(200), endAngle: .degrees(340), clockwise: false)
                ctx.stroke(shoulders, with: .color(color), style: stroke)
            case "globe":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.14, y: h * 0.14, width: w * 0.72, height: h * 0.72)), with: .color(color), style: stroke)
                line(0.14, 0.50, 0.86, 0.50)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.32, y: h * 0.14, width: w * 0.36, height: h * 0.72)), with: .color(color), style: stroke)
            case "moon":
                var moon = Path()
                moon.addArc(center: CGPoint(x: w * 0.52, y: h * 0.50), radius: w * 0.34, startAngle: .degrees(40), endAngle: .degrees(290), clockwise: false)
                ctx.stroke(moon, with: .color(color), style: stroke)
            case "shield", "secure":
                var p = Path()
                p.move(to: CGPoint(x: w * 0.50, y: h * 0.10))
                p.addLine(to: CGPoint(x: w * 0.82, y: h * 0.24))
                p.addLine(to: CGPoint(x: w * 0.82, y: h * 0.52))
                p.addQuadCurve(to: CGPoint(x: w * 0.50, y: h * 0.90), control: CGPoint(x: w * 0.74, y: h * 0.78))
                p.addQuadCurve(to: CGPoint(x: w * 0.18, y: h * 0.52), control: CGPoint(x: w * 0.26, y: h * 0.78))
                p.addLine(to: CGPoint(x: w * 0.18, y: h * 0.24))
                p.closeSubpath()
                ctx.stroke(p, with: .color(color), style: stroke)
                line(0.38, 0.50, 0.48, 0.62)
                line(0.48, 0.62, 0.66, 0.38)
            case "bell":
                var bell = Path()
                bell.move(to: CGPoint(x: w * 0.22, y: h * 0.64))
                bell.addLine(to: CGPoint(x: w * 0.30, y: h * 0.50))
                bell.addLine(to: CGPoint(x: w * 0.30, y: h * 0.38))
                bell.addQuadCurve(to: CGPoint(x: w * 0.50, y: h * 0.16), control: CGPoint(x: w * 0.30, y: h * 0.16))
                bell.addQuadCurve(to: CGPoint(x: w * 0.70, y: h * 0.38), control: CGPoint(x: w * 0.70, y: h * 0.16))
                bell.addLine(to: CGPoint(x: w * 0.70, y: h * 0.50))
                bell.addLine(to: CGPoint(x: w * 0.78, y: h * 0.64))
                bell.closeSubpath()
                ctx.stroke(bell, with: .color(color), style: stroke)
                line(0.42, 0.76, 0.58, 0.76)
            case "link":
                line(0.38, 0.62, 0.62, 0.38)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.12, y: h * 0.28, width: w * 0.42, height: h * 0.42)), with: .color(color), style: stroke)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.46, y: h * 0.28, width: w * 0.42, height: h * 0.42)), with: .color(color), style: stroke)
            case "document":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.24, y: h * 0.12, width: w * 0.52, height: h * 0.76), cornerRadius: 4), with: .color(color), style: stroke)
                line(0.36, 0.42, 0.64, 0.42)
                line(0.36, 0.56, 0.64, 0.56)
            case "settings":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.38, y: h * 0.38, width: w * 0.24, height: h * 0.24)), with: .color(color), style: stroke)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.20, y: h * 0.20, width: w * 0.60, height: h * 0.60)), with: .color(color), style: stroke)
            case "help", "info":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.14, y: h * 0.14, width: w * 0.72, height: h * 0.72)), with: .color(color), style: stroke)
                ctx.fill(Path(ellipseIn: CGRect(x: w * 0.46, y: h * 0.66, width: w * 0.08, height: h * 0.08)), with: .color(color))
            case "people":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.26, y: h * 0.22, width: w * 0.24, height: h * 0.24)), with: .color(color), style: stroke)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.54, y: h * 0.26, width: w * 0.20, height: h * 0.20)), with: .color(color), style: stroke)
            case "logout":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.16, y: h * 0.18, width: w * 0.40, height: h * 0.64), cornerRadius: 4), with: .color(color), style: stroke)
                line(0.42, 0.50, 0.84, 0.50)
                line(0.70, 0.36, 0.84, 0.50)
                line(0.70, 0.64, 0.84, 0.50)
            case "trash":
                line(0.22, 0.30, 0.78, 0.30)
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.28, y: h * 0.30, width: w * 0.44, height: h * 0.52), cornerRadius: 3), with: .color(color), style: stroke)
            case "check":
                line(0.22, 0.52, 0.42, 0.72)
                line(0.42, 0.72, 0.80, 0.28)
            case "plan":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.26, y: h * 0.18, width: w * 0.48, height: h * 0.66), cornerRadius: 4), with: .color(color), style: stroke)
            case "money":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.16, y: h * 0.28, width: w * 0.68, height: h * 0.46), cornerRadius: 6), with: .color(color), style: stroke)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.42, y: h * 0.43, width: w * 0.16, height: h * 0.16)), with: .color(color), style: stroke)
            case "eye":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.12, y: h * 0.32, width: w * 0.76, height: h * 0.36)), with: .color(color), style: stroke)
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.40, y: h * 0.40, width: w * 0.20, height: h * 0.20)), with: .color(color), style: stroke)
            case "lock":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.24, y: h * 0.46, width: w * 0.52, height: h * 0.38), cornerRadius: 6), with: .color(color), style: stroke)
                var shackle = Path()
                shackle.addArc(center: CGPoint(x: w * 0.50, y: h * 0.34), radius: w * 0.18, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: false)
                ctx.stroke(shackle, with: .color(color), style: stroke)
            case "text":
                line(0.22, 0.28, 0.78, 0.28)
                line(0.50, 0.28, 0.50, 0.76)
            case "clock":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.16, y: h * 0.16, width: w * 0.68, height: h * 0.68)), with: .color(color), style: stroke)
                line(0.50, 0.50, 0.50, 0.30)
                line(0.50, 0.50, 0.66, 0.58)
            case "chart":
                line(0.22, 0.74, 0.22, 0.48)
                line(0.42, 0.74, 0.42, 0.32)
                line(0.62, 0.74, 0.62, 0.40)
                line(0.82, 0.74, 0.82, 0.22)
            case "wifi":
                var a1 = Path(); a1.addArc(center: CGPoint(x: w * 0.50, y: h * 0.48), radius: w * 0.38, startAngle: .degrees(200), endAngle: .degrees(340), clockwise: false)
                ctx.stroke(a1, with: .color(color), style: stroke)
                ctx.fill(Path(ellipseIn: CGRect(x: w * 0.45, y: h * 0.71, width: w * 0.10, height: h * 0.10)), with: .color(color))
            case "mail":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.14, y: h * 0.26, width: w * 0.72, height: h * 0.50), cornerRadius: 4), with: .color(color), style: stroke)
                line(0.14, 0.30, 0.50, 0.54)
                line(0.86, 0.30, 0.50, 0.54)
            case "calendar":
                ctx.stroke(Path(roundedRect: CGRect(x: w * 0.18, y: h * 0.22, width: w * 0.64, height: h * 0.60), cornerRadius: 4), with: .color(color), style: stroke)
                line(0.18, 0.38, 0.82, 0.38)
            case "heart":
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.22, y: h * 0.28, width: w * 0.56, height: h * 0.50)), with: .color(color), style: stroke)
            case "add":
                line(0.50, 0.18, 0.50, 0.82)
                line(0.18, 0.50, 0.82, 0.50)
            case "qr":
                ctx.stroke(Path(CGRect(x: w * 0.14, y: h * 0.14, width: w * 0.28, height: h * 0.28)), with: .color(color), style: stroke)
                ctx.stroke(Path(CGRect(x: w * 0.58, y: h * 0.14, width: w * 0.28, height: h * 0.28)), with: .color(color), style: stroke)
                ctx.stroke(Path(CGRect(x: w * 0.14, y: h * 0.58, width: w * 0.28, height: h * 0.28)), with: .color(color), style: stroke)
            case "moments":
                line(0.18, 0.30, 0.82, 0.30)
                line(0.18, 0.50, 0.82, 0.50)
                line(0.18, 0.70, 0.82, 0.70)
            default:
                ctx.stroke(Path(ellipseIn: CGRect(x: w * 0.22, y: h * 0.22, width: w * 0.56, height: h * 0.56)), with: .color(color), style: stroke)
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}
