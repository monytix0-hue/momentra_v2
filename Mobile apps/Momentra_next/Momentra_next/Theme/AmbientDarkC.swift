import SwiftUI
import UIKit

struct AmbientAppearance {
    let accent: Color
    let headerEnd: Color
    let cardStart: Color
    let cardEnd: Color
    let cardBorder: Color
}

enum AmbientDarkC {
    static let base = Color(hex: 0x081426)
    static let navFill = Color(hex: 0x10243A, alpha: 0.94)
    static let headerStart = Color(hex: 0x081426, alpha: 0.96)
    static let shadow = Color.black.opacity(0.16)
    static let pulseMoneyStart = Color(hex: 0x20536B)
    static let pulseMoneyEnd = Color(hex: 0x153348)
    static let pulseMovementStart = Color(hex: 0x205B4C)
    static let pulseMovementEnd = Color(hex: 0x123B36)
    static let pulseMovementBorder = Color(hex: 0xA8E6C7, alpha: 0.12)
    static let pulseRecoveryStart = Color(hex: 0x493660)
    static let pulseRecoveryEnd = Color(hex: 0x29213F)
    static let pulseRecoveryBorder = Color(hex: 0xD5C5F5, alpha: 0.12)
    static let pulseComingStart = Color(hex: 0x5C4529)
    static let pulseComingEnd = Color(hex: 0x382D20)
    static let pulseComingBorder = Color(hex: 0xF4D8AC, alpha: 0.12)

    static func of(_ context: AppContextKind) -> AmbientAppearance {
        switch context {
        case .personal:
            return AmbientAppearance(
                accent: MomentraTokens.personal,
                headerEnd: Color(hex: 0x1E3B50, alpha: 0.92),
                cardStart: Color(hex: 0x19354B),
                cardEnd: Color(hex: 0x10243A),
                cardBorder: MomentraTokens.personal.opacity(0.12)
            )
        case .group:
            return AmbientAppearance(
                accent: MomentraTokens.group,
                headerEnd: Color(hex: 0x2C2850, alpha: 0.92),
                cardStart: Color(hex: 0x26354E),
                cardEnd: Color(hex: 0x17283C),
                cardBorder: MomentraTokens.group.opacity(0.12)
            )
        case .business:
            return AmbientAppearance(
                accent: MomentraTokens.business,
                headerEnd: Color(hex: 0x0C3A36, alpha: 0.92),
                cardStart: Color(hex: 0x1B3E46),
                cardEnd: Color(hex: 0x14283A),
                cardBorder: MomentraTokens.business.opacity(0.12)
            )
        }
    }

    static func ofAccent(_ accent: Color) -> AmbientAppearance {
        if accent == MomentraTokens.group { return of(.group) }
        if accent == MomentraTokens.business { return of(.business) }
        return of(.personal)
    }
}

struct AmbientCanvasBackground: View {
    let appearance: AmbientAppearance
    var body: some View {
        GeometryReader { geo in
            ZStack {
                AmbientDarkC.base
                Ellipse()
                    .fill(
                        RadialGradient(
                            colors: [
                                appearance.accent.opacity(0.20),
                                appearance.accent.opacity(0.07),
                                Color.clear,
                            ],
                            center: .center,
                            startRadius: 0,
                            endRadius: max(geo.size.width, 460) / 2
                        )
                    )
                    .frame(width: geo.size.width * 2, height: 920)
                    .position(x: geo.size.width * 0.88, y: 0)
            }
        }
        .allowsHitTesting(false)
    }
}

struct AmbientHeaderBackground: View {
    let appearance: AmbientAppearance
    var body: some View {
        LinearGradient(
            colors: [AmbientDarkC.headerStart, appearance.headerEnd],
            startPoint: UnitPoint(x: 0, y: 0.15),
            endPoint: UnitPoint(x: 1, y: 0.85)
        )
    }
}

struct AmbientDefaultCardBackground: View {
    let appearance: AmbientAppearance
    var radius: CGFloat = 16
    var body: some View {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
            .fill(
                LinearGradient(
                    colors: [appearance.cardStart, appearance.cardEnd],
                    startPoint: UnitPoint(x: 0.15, y: 0),
                    endPoint: UnitPoint(x: 0.85, y: 1)
                )
            )
            .overlay(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .stroke(appearance.cardBorder, lineWidth: 1)
            )
            .shadow(color: AmbientDarkC.shadow, radius: 11, y: 8)
    }
}

enum PersonalCanvasVariant: String, CaseIterable {
    case navy
    case pure
    case obsidian
    case charcoal

    var fill: Color {
        switch self {
        case .navy: return AmbientDarkC.base
        case .pure: return Color(hex: 0x000000)
        case .obsidian: return Color(hex: 0x101012)
        case .charcoal: return Color(hex: 0x1C1C1E)
        }
    }

    static let `default` = PersonalCanvasVariant.obsidian

    static func fromId(_ raw: String?) -> PersonalCanvasVariant {
        PersonalCanvasVariant(rawValue: raw?.lowercased() ?? "") ?? .default
    }
}

enum PersonalContentCanvasTokens {
    static let pureBlack = PersonalCanvasVariant.pure.fill
    static let obsidian = PersonalCanvasVariant.obsidian.fill
    static let charcoal = PersonalCanvasVariant.charcoal.fill
    static let `default` = PersonalCanvasVariant.default.fill
}

enum PersonalCanvasPreview {
    static let storageKey = "nxt_canvas"

    static func applyDebugId(_ raw: String?) {
        #if DEBUG
        UserDefaults.standard.set(PersonalCanvasVariant.fromId(raw).rawValue, forKey: storageKey)
        #endif
    }

    static var resolved: PersonalCanvasVariant {
        #if DEBUG
        return PersonalCanvasVariant.fromId(UserDefaults.standard.string(forKey: storageKey))
        #else
        return .default
        #endif
    }
}

struct PersonalContentCanvas: View {
    var variant: PersonalCanvasVariant = PersonalCanvasPreview.resolved
    var body: some View {
        variant.fill
            .allowsHitTesting(false)
    }
}

/// NXT-DS-02.5 shared Obsidian shell and neutral utility surfaces. Cards keep existing palettes.
enum UnifiedObsidian {
    static let canvas = Color(hex: 0x101012)
    static let topBar = Color(hex: 0x19191C)
    static let statusBar = Color(hex: 0x19191C)
    static let bottomNav = Color(hex: 0x19191C)
    static let contextSwitcher = Color(hex: 0x25252B)
    static let control = Color(hex: 0x242428)
    static let elevated = Color(hex: 0x242428)
    static let raised = Color(hex: 0x2C2C30)
    static let border = Color.white.opacity(0.10)
    static let textPrimary = Color(hex: 0xF5F5F7)
    static let textSecondary = Color(hex: 0xA8ABB3)

    static func applies(to context: AppContextKind) -> Bool { true }

    static func accent(for context: AppContextKind) -> Color {
        switch context {
        case .personal: MomentraTokens.personal
        case .group: MomentraTokens.group
        case .business: MomentraTokens.business
        }
    }
}

struct UnifiedContentCanvas: View {
    var body: some View {
        UnifiedObsidian.canvas
            .allowsHitTesting(false)
    }
}

struct AmbientPulsePanelBackground: View {
    let start: Color
    let end: Color
    let border: Color
    var radius: CGFloat = 16
    var body: some View {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
            .fill(
                LinearGradient(
                    colors: [start, end],
                    startPoint: UnitPoint(x: 0.15, y: 0),
                    endPoint: UnitPoint(x: 0.85, y: 1)
                )
            )
            .overlay(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .stroke(border, lineWidth: 1)
            )
            .shadow(color: AmbientDarkC.shadow, radius: 11, y: 8)
    }
}
