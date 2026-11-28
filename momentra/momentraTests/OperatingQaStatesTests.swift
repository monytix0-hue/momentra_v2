import XCTest
@testable import momentra

/// DST-QA-STATE overlays + Saved toast (Figma `34:16855`, `81:16461`, `71:17930`, `71:17922`, `71:17913`).
final class OperatingQaStatesTests: XCTestCase {

    func testOverlayCopyMatchesFigma() {
        XCTAssertEqual(OperatingQaStates.copy(.validation).title, "Can't save yet")
        XCTAssertEqual(OperatingQaStates.copy(.saving).secondary, "Wait")
        XCTAssertEqual(OperatingQaStates.copy(.saving).primary, "Back to hub")
        XCTAssertTrue(OperatingQaStates.copy(.permission).body.contains("on this Moment"))
        XCTAssertEqual(OperatingQaStates.copy(.discard).secondary, "Keep editing")
        XCTAssertEqual(OperatingQaStates.copy(.discard).primary, "Discard")
        XCTAssertEqual(OperatingQaStates.savedTitle, "Saved · posted once")
        XCTAssertEqual(OperatingQaStates.savedBody, "Pulse · Moments · Life · Memory updated")
        XCTAssertEqual(OperatingQaStates.savedAction, "View")
    }

    func testFailureRoutesForbiddenToPermission() {
        XCTAssertEqual(OperatingQaStates.stateForFailure("HTTP 403 Forbidden"), .permission)
        XCTAssertEqual(OperatingQaStates.stateForFailure("Your role cannot post"), .permission)
        XCTAssertEqual(OperatingQaStates.stateForFailure("UPI reference is required."), .validation)
        XCTAssertEqual(OperatingQaStates.stateForFailure(nil), .validation)
    }

    func testCleanDismissClosesImmediately() {
        let qa = OperatingQaController()
        var closed = false
        qa.requestDismiss { closed = true }
        XCTAssertTrue(closed)
        XCTAssertNil(qa.overlay)
    }

    func testDirtyDismissAsksDiscardThenKeepEditing() {
        let qa = OperatingQaController()
        qa.dirty = true
        var closed = false
        qa.requestDismiss { closed = true }
        XCTAssertEqual(qa.overlay, .discard)
        XCTAssertFalse(closed)
        qa.onSecondary()
        XCTAssertNil(qa.overlay)
        XCTAssertFalse(closed)
        XCTAssertTrue(qa.dirty)

        qa.requestDismiss { closed = true }
        qa.onPrimary(closeSheet: {})
        XCTAssertTrue(closed)
        XCTAssertFalse(qa.dirty)
    }

    func testSavingCannotBeDismissedAndWaitKeepsOverlay() {
        let qa = OperatingQaController()
        qa.beginSaving()
        var closed = false
        qa.requestDismiss { closed = true }
        XCTAssertFalse(closed)
        qa.onSecondary()
        XCTAssertEqual(qa.overlay, .saving)
    }

    func testBackToHubWhileSavingBackgroundsTheSave() {
        let qa = OperatingQaController()
        qa.dirty = true
        qa.beginSaving()
        var closed = false
        qa.onPrimary { closed = true }
        XCTAssertTrue(closed)
        XCTAssertNil(qa.overlay)
        XCTAssertTrue(qa.backgrounded)
        // Save lands later → hub toast, no second dismiss.
        XCTAssertTrue(qa.finishSaved())
        XCTAssertFalse(qa.backgrounded)
    }

    func testBackgroundedFailureGoesToHubNotOverlay() {
        let qa = OperatingQaController()
        qa.beginSaving()
        qa.onPrimary(closeSheet: {})
        XCTAssertTrue(qa.finishFailed("500"))
        XCTAssertNil(qa.overlay)
    }

    func testForegroundFailureShowsOverlayAndBackToHubCloses() {
        let qa = OperatingQaController()
        qa.beginSaving()
        XCTAssertFalse(qa.finishFailed("403 forbidden"))
        XCTAssertEqual(qa.overlay, .permission)
        var closed = false
        qa.onPrimary { closed = true }
        XCTAssertTrue(closed)
        XCTAssertNil(qa.overlay)

        qa.showValidation()
        XCTAssertEqual(qa.overlay, .validation)
        qa.onSecondary()
        XCTAssertNil(qa.overlay)
    }

    func testForegroundSaveDoesNotReportBackgrounded() {
        let qa = OperatingQaController()
        qa.beginSaving()
        XCTAssertFalse(qa.finishSaved())
        XCTAssertNil(qa.overlay)
    }

    func testLoadingCopyTreatsLikeSavingWait() {
        XCTAssertEqual(OperatingQaStates.copy(.loading).title, "Still working…")
        XCTAssertEqual(OperatingQaStates.copy(.loading).secondary, "Wait")
        XCTAssertEqual(OperatingQaStates.copy(.loading).primary, "Back to hub")
        XCTAssertEqual(OperatingQaStates.marketing(.loading).title, "Still working…")
        let qa = OperatingQaController()
        qa.beginLoading()
        var dismissed = false
        qa.requestDismiss { dismissed = true }
        XCTAssertFalse(dismissed)
        XCTAssertEqual(qa.overlay, .loading)
        qa.onSecondary()
        XCTAssertEqual(qa.overlay, .loading)
    }
}
