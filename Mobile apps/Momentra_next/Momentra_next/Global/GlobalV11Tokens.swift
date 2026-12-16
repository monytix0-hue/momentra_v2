import SwiftUI

/// V1.1 Orange Global tokens from Momentra_Global_App_States_V1_1_Orange.html.
enum GlobalV11Tokens {
    static let canvas = Color(hex: 0x070E19)
    static let phoneBg = Color(hex: 0x0B1525)
    static let panel = Color(hex: 0x111E30)
    static let card = Color(hex: 0x17283C)
    static let line = Color(hex: 0x293E53)
    static let text = Color(hex: 0xF0F5FC)
    static let muted = Color(hex: 0xA7BBCF)
    static let gold = Color(hex: 0xF5A623)
    static let light = Color(hex: 0xFFD59A)
    static let orange = Color(hex: 0xED801E)
    static let ink = Color(hex: 0x291B0D)
    static let personal = Color(hex: 0x76D9FA)
    static let group = Color(hex: 0xBCA8FA)
    static let business = Color(hex: 0x00DCA0)
    static let mintSoft = Color(hex: 0x8DE6C0)
    static let fieldBg = Color(hex: 0x102033)
    static let fieldBorder = Color(hex: 0x3B5369)
    static let rowList = Color(hex: 0x142438)
    static let rowBorder = Color(hex: 0x2D445B)
    static let iconShell = Color(hex: 0x472F22)
    static let iconShellInk = Color(hex: 0xFFD49A)
    static let navBar = Color(hex: 0x101B2B)
    static let sheet = Color(hex: 0x101E2E)
    static let overlay = Color.black.opacity(0.69)
    static let error = Color(hex: 0xFFB0B5)
    static let danger = Color(hex: 0x6E2939)
    static let dangerInk = Color(hex: 0xFFE6EA)
    static let secondaryBtn = Color(hex: 0x17283B)
    static let secondaryBorder = Color(hex: 0x40546C)
    static let settingLabel = Color(hex: 0xE8AB70)
    static let galleryBtn = Color(hex: 0x39291F)
    static let galleryBorder = Color(hex: 0x82542C)

    static let heroBrush = LinearGradient(
        colors: [Color(hex: 0xFFE1B3), Color(hex: 0xFFCA82), Color(hex: 0xF6A84A)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let heroDarkBrush = LinearGradient(
        colors: [Color(hex: 0x34291F), Color(hex: 0x232733)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let authIllustrationBrush = LinearGradient(
        colors: [Color(hex: 0x4A3524), Color(hex: 0x30292C), Color(hex: 0x233040)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let userCardBrush = LinearGradient(
        colors: [Color(hex: 0x423023), Color(hex: 0x26303E)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
    static let artStageBrush = RadialGradient(
        colors: [Color(hex: 0x493826), Color(hex: 0x2B2929), Color(hex: 0x172539)],
        center: .center,
        startRadius: 8,
        endRadius: 120
    )
}

struct GlobalV11ToastSpec: Identifiable, Equatable {
    var id: String
    var label: String
    var title: String
    var copy: String
    var icon: String
    var action: String?
    var durationMs: Int
}

enum GlobalV11ToastTypes {
    static let all: [GlobalV11ToastSpec] = [
        .init(id: "success", label: "Success", title: "Saved successfully", copy: "Your expense was recorded in this demo.", icon: "check", action: nil, durationMs: 3500),
        .init(id: "info", label: "Information", title: "Invitation copied", copy: "Share the demo link with your group.", icon: "info", action: nil, durationMs: 3500),
        .init(id: "warning", label: "Warning", title: "Budget almost used", copy: "Review the budget before adding another expense.", icon: "alert", action: "View budget", durationMs: 6000),
        .init(id: "error", label: "Error", title: "Couldn’t save changes", copy: "Your draft is still available.", icon: "alert", action: "Retry", durationMs: 0),
        .init(id: "undo", label: "Undo / reversible", title: "Task marked complete", copy: "You can undo this change.", icon: "check", action: "Undo", durationMs: 6500),
        .init(id: "deleted", label: "Destructive result", title: "Draft discarded", copy: "The local draft was removed.", icon: "trash", action: nil, durationMs: 4000),
        .init(id: "offline", label: "Offline", title: "No connection", copy: "We’ll keep safe changes locally.", icon: "wifi", action: "View queue", durationMs: 0),
        .init(id: "queued", label: "Queued", title: "Change queued", copy: "Not posted until synchronization succeeds.", icon: "clock", action: "View queue", durationMs: 0),
        .init(id: "sync", label: "Syncing", title: "Syncing changes…", copy: "Please keep this screen open.", icon: "refresh", action: nil, durationMs: 0),
        .init(id: "syncSuccess", label: "Sync complete", title: "You’re up to date", copy: "Demo queue is empty.", icon: "check", action: nil, durationMs: 3500),
        .init(id: "permission", label: "Permission", title: "Access unavailable", copy: "You can still use manual entry.", icon: "secure", action: "Settings", durationMs: 0),
        .init(id: "validation", label: "Validation", title: "Check the required fields", copy: "Fix the highlighted inputs.", icon: "alert", action: "Edit", durationMs: 0),
        .init(id: "duplicate", label: "Duplicate prevented", title: "Already recorded", copy: "Review the existing record instead.", icon: "copy", action: "View", durationMs: 6000),
        .init(id: "partial", label: "Partial success", title: "Some items saved", copy: "2 saved, 1 needs review in this example.", icon: "alert", action: "Review", durationMs: 0),
        .init(id: "announcement", label: "New announcement", title: "Workshop schedule updated", copy: "Check your Offsite agenda.", icon: "bell", action: "View update", durationMs: 6000),
        .init(id: "reminder", label: "Reminder", title: "Rent due tomorrow", copy: "Review your household bills.", icon: "clock", action: "View bill", durationMs: 6000),
        .init(id: "upload", label: "Upload complete", title: "Attachment ready", copy: "File metadata saved in this preview.", icon: "check", action: "View", durationMs: 4500),
        .init(id: "access", label: "Access changed", title: "Your role was updated", copy: "Review your permissions before editing.", icon: "secure", action: "Details", durationMs: 0),
        .init(id: "payment", label: "Manual money record", title: "Contribution recorded", copy: "No money was transferred by Momentra.", icon: "money", action: "View record", durationMs: 5000),
        .init(id: "session", label: "Session expired", title: "Sign in to continue", copy: "Your protected workspace is locked.", icon: "secure", action: "Sign in", durationMs: 0),
    ]

    static func spec(_ id: String) -> GlobalV11ToastSpec {
        all.first { $0.id == id } ?? all[0]
    }
}

enum GlobalV11Btn { case primary, secondary, ghost, danger }
enum GlobalV11Chrome { case splash, authLogo, titled, group }
