import XCTest

final class PersonalSheetWalkUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = true
        app = XCUIApplication()
        app.launch()
    }

    @MainActor
    func testSignedInPersonalSheets() throws {
        let creds = loadCreds()
        waitWelcome()
        shot("ios_01_welcome")
        tap("Sign in")
        XCTAssertTrue(app.staticTexts["Good to see you."].waitForExistence(timeout: 8))
        shot("ios_02_signin")
        fill("Email", creds.email)
        fill("Password", creds.password, secure: true)
        shot("ios_03_signin_filled")
        if app.buttons["Sign in"].exists {
            app.buttons["Sign in"].tap()
        }

        let pulse = app.staticTexts["Life in motion."]
        let deadline = Date().addingTimeInterval(50)
        while Date() < deadline {
            if pulse.exists { break }
            if app.buttons["Continue to onboarding"].exists {
                app.buttons["Continue to onboarding"].tap()
                sleep(1)
                continue
            }
            for label in ["Continue", "Skip", "Finish", "Done", "Get started", "Not now"] {
                if app.buttons[label].exists {
                    app.buttons[label].tap()
                    sleep(1)
                    break
                }
            }
            if app.buttons["Personal"].exists && !pulse.exists {
                app.buttons["Personal"].tap()
            }
            sleep(1)
        }
        shot("ios_04_after_auth")
        XCTAssertTrue(pulse.waitForExistence(timeout: 20), "expected Personal Pulse after sign-in")
        shot("ios_05_pulse")

        openAndAssertSheet(tap: "Explore my money", title: "MyMoney", shotName: "ios_06_pulse_mymoney")
        openAndAssertSheet(tap: "MOVEMENT", title: "My Fitness", shotName: "ios_07_pulse_movement")
        openAndAssertSheet(tap: "RECOVERY", title: "My Recovery", shotName: "ios_08_pulse_recovery")
        openAndAssertSheet(tap: "COMING UP", title: "My Time", shotName: "ios_09_pulse_coming_up")

        goTab("Moments")
        shot("ios_10_moments")
        openAndAssertSheet(tap: "+ New Moment", title: "Create a Moment", shotName: "ios_11_new_moment")

        goTab("Life")
        shot("ios_13_life")
        openAndAssertSheet(tap: "View MyMoney ›", title: "MyMoney", shotName: "ios_14_life_mymoney")
        openAndAssertSheet(tap: "My Time", title: "My Time", shotName: "ios_15_life_time")
        openAndAssertSheet(tap: "My Fitness", title: "My Fitness", shotName: "ios_16_life_fitness")
        openAndAssertSheet(tap: "My Recovery", title: "My Recovery", shotName: "ios_17_life_recovery")
        openAndAssertSheet(tap: "My People", title: "My People", shotName: "ios_18_life_people")
        openAndAssertSheet(tap: "My Experiences", title: "My Experiences", shotName: "ios_19_life_experiences")

        goTab("Memory")
        shot("ios_20_memory")
        openAndAssertSheet(tap: "Relive my month", title: "Your story", shotName: "ios_21_memory_relive")
        openAndAssertSheet(tap: "View all recorded activities", title: "Activity center", shotName: "ios_22_memory_activity")
    }

    private func loadCreds() -> (email: String, password: String) {
        let text = (try? String(contentsOfFile: "/tmp/nxt032f-device.env")) ?? ""
        var email = ""
        var password = ""
        for line in text.split(separator: "\n") {
            let parts = line.split(separator: "=", maxSplits: 1).map(String.init)
            guard parts.count == 2 else { continue }
            let v = parts[1]
                .trimmingCharacters(in: .whitespacesAndNewlines)
                .trimmingCharacters(in: CharacterSet(charactersIn: "\"'"))
            if parts[0] == "MAESTRO_EMAIL" { email = v }
            if parts[0] == "MAESTRO_PASSWORD" { password = v }
        }
        XCTAssertFalse(email.isEmpty || password.isEmpty, "missing /tmp/nxt032f-device.env credentials")
        return (email, password)
    }

    private func waitWelcome() {
        XCTAssertTrue(app.buttons["Sign in"].waitForExistence(timeout: 20), "welcome Sign in")
    }

    private func goTab(_ name: String) {
        closeSheetIfOpen()
        if let tab = firstHittable(name) {
            tab.tap()
        } else {
            app.buttons[name].tap()
        }
        sleep(1)
    }

    private func openAndAssertSheet(tap label: String, title: String, shotName: String) {
        closeSheetIfOpen()
        if firstHittable(label) == nil {
            app.swipeUp()
            sleep(1)
        }
        guard let target = firstHittable(label) ?? firstExisting(label) else {
            XCTFail("missing \(label)")
            shot("\(shotName)_missing")
            return
        }
        target.tap()
        let close = app.buttons["Close"]
        let titleOk = app.staticTexts[title].waitForExistence(timeout: 4)
        let opened = close.waitForExistence(timeout: 4) && titleOk
        shot(shotName)
        XCTAssertTrue(opened, "\(label) -> sheet \(title)")
        closeSheetIfOpen()
    }

    private func closeSheetIfOpen() {
        let close = app.buttons["Close"]
        if close.waitForExistence(timeout: 1) {
            close.tap()
            _ = close.waitForNonExistence(timeout: 3)
        }
    }

    private func tap(_ label: String) {
        let button = app.buttons[label]
        XCTAssertTrue(button.waitForExistence(timeout: 8), label)
        button.tap()
    }

    private func fill(_ label: String, _ value: String, secure: Bool = false) {
        let field = secure ? app.secureTextFields[label] : app.textFields[label]
        XCTAssertTrue(field.waitForExistence(timeout: 6), "field \(label)")
        field.tap()
        field.typeText(value)
    }

    private func firstExisting(_ label: String) -> XCUIElement? {
        [app.buttons[label], app.staticTexts[label], app.otherElements[label]].first(where: { $0.exists })
    }

    private func firstHittable(_ label: String) -> XCUIElement? {
        if let el = firstExisting(label), el.isHittable { return el }
        let matches = app.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ OR label CONTAINS %@", label, label)
        )
        for i in 0..<min(matches.count, 16) {
            let el = matches.element(boundBy: i)
            if el.exists && el.isHittable { return el }
        }
        return nil
    }

    private func shot(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        let data = app.screenshot().pngRepresentation
        let dir = URL(fileURLWithPath: "/tmp/nxt-ios-sheets")
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try? data.write(to: dir.appendingPathComponent("\(name).png"))
    }
}
