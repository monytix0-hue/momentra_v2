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
    }

    var body: some Scene {
        WindowGroup {
            MomentraRootView()
                .environmentObject(authModel)
                .preferredColorScheme(.dark)
        }
    }
}
