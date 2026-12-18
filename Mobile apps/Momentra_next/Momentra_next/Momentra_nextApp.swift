//
//  Momentra_nextApp.swift
//  Momentra_next — NR01 shell entry
//

import SwiftUI
import FirebaseCore

@main
struct Momentra_nextApp: App {
    @StateObject private var authModel = AuthViewModel()

    init() {
        if FirebaseApp.app() == nil {
            FirebaseApp.configure()
        }
        #if DEBUG
        let args = ProcessInfo.processInfo.arguments
        if let idx = args.firstIndex(of: "-nxt_canvas"), args.indices.contains(idx + 1) {
            PersonalCanvasPreview.applyDebugId(args[idx + 1])
        }
        if let idx = args.firstIndex(of: "-nxt_pulse"), args.indices.contains(idx + 1) {
            PersonalPulseFixturePreview.applyDebugId(args[idx + 1])
        }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            MomentraRootView()
                .environmentObject(authModel)
                .preferredColorScheme(.dark)
        }
    }
}
