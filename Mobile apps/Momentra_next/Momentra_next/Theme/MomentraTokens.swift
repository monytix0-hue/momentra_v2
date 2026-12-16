import SwiftUI

/// Cross-platform token mapping aligned to Master V1.7 / Global V1.4 / context HTML.
/// Authority: approved HTML prototypes (not Material / default SwiftUI system chrome).
enum MomentraTokens {
    // Surfaces — Master / Business canvas contract
    static let canvas = Color(hex: 0x081426)
    static let canvasDeep = Color(hex: 0x070E19)
    static let sheet = Color(hex: 0x10243A)
    static let card = Color(hex: 0x19354B)
    static let sheetFill = Color(hex: 0x101B2B)
    static let qaChoice = Color(hex: 0x223346)
    static let qaChoiceOn = Color(hex: 0x193B50)
    static let border = Color(hex: 0x304D64)
    static let overlay = Color.black.opacity(0.6)

    // Ink
    static let text = Color(hex: 0xF4F7FC)
    static let textSecondary = Color(hex: 0xC1D0DF)
    static let muted = Color(hex: 0x94A3B8)
    static let inkOnAccent = Color(hex: 0x081426)

    // Context fills (prototype authority)
    static let personal = Color(hex: 0x76D9FA)
    static let personalSoft = Color(hex: 0xA3E8FA)
    static let group = Color(hex: 0xBCA8FA)
    static let groupSoft = Color(hex: 0xD4C5FF)
    static let business = Color(hex: 0x00DCA0)
    static let businessSoft = Color(hex: 0x8DE6C0)
    static let businessMint = Color(hex: 0x79E9BC)
    static let globalPrimary = Color(hex: 0xF5A623)
    static let globalSoft = Color(hex: 0xFFD59A)
    static let brandGold = Color(hex: 0xFFCF71)

    // Signals
    static let success = Color(hex: 0x79E9BC)
    static let warning = Color(hex: 0xFFCF71)
    static let error = Color(hex: 0xFF9CAE)
    static let info = Color(hex: 0x76D9FA)

    enum Radius {
        static let chip: CGFloat = 12
        static let control: CGFloat = 14
        static let card: CGFloat = 16
        static let panel: CGFloat = 20
        static let pill: CGFloat = 999
        static let sheetTop: CGFloat = 26
    }

    enum Space {
        static let s1: CGFloat = 4
        static let s2: CGFloat = 8
        static let s3: CGFloat = 12
        static let s4: CGFloat = 16
        static let s5: CGFloat = 20
        static let s6: CGFloat = 24
    }

    enum TypeSize {
        static let label: CGFloat = 12
        static let body: CGFloat = 14
        static let bodyLarge: CGFloat = 16
        static let title: CGFloat = 20
        static let display: CGFloat = 24
    }
}

extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: alpha
        )
    }
}

enum DesignSystemThemeId {
    case global, personal, group, business

    var accent: Color {
        switch self {
        case .global: MomentraTokens.globalPrimary
        case .personal: MomentraTokens.personal
        case .group: MomentraTokens.group
        case .business: MomentraTokens.business
        }
    }
}
