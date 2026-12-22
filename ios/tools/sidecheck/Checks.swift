import XCTest

// Taps the Duo's sidebar in the installed Slate app (debug build, launched with -sidebar) and saves a picture after each step.
final class Checks: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.djvillhard.slate")

    func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        try? png.write(to: URL(fileURLWithPath: "/tmp/sidecheck/\(name).png"))
        print("SHOT \(name) web=\(app.webViews.firstMatch.frame) window=\(app.windows.firstMatch.frame)")
    }
    func tap(_ label: String) {
        let b = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@ AND elementType IN %@", label, [XCUIElement.ElementType.button.rawValue, XCUIElement.ElementType.tab.rawValue])).firstMatch
        let there = b.waitForExistence(timeout: 8)
        XCTAssertTrue(there, "no button called \(label)")
        if there { print("TAP \(label) \(b.frame) hittable=\(b.isHittable)"); b.tap() }
        sleep(3)
    }
    // the page really changed: its title text is on screen
    func page(_ text: String) { XCTAssertTrue(app.webViews.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch.waitForExistence(timeout: 8), "page doesn't show \(text)") }

    func testSidebar() {
        continueAfterFailure = true
        XCUIDevice.shared.orientation = .portrait
        app.launchArguments = ["-sidebar"]
        app.launch()
        sleep(20)
        shot("1-slate")
        print(app.debugDescription.prefix(9000))
        tap("Next day"); shot("2-next-day")
        tap("All games"); page("Tomorrow"); shot("3-all-games")
        tap("More pages"); shot("4-more"); tap("Teams"); page("Teams"); shot("5-teams")
        tap("Explore"); page("Explore"); shot("6-explore")
        tap("Slate")
        tap("More"); shot("7-menu")
        tap("Settings"); page("Settings"); shot("8-settings")
        app.webViews.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'Look and text'")).firstMatch.tap(); sleep(2); shot("9-opened")
        tap("Back"); shot("10-back")
        tap("Slate"); tap("Search"); shot("11-search")
        XCUIDevice.shared.orientation = .landscapeLeft; sleep(5); shot("12-turned")
        print(app.debugDescription.prefix(5000))
        XCUIDevice.shared.orientation = .portrait; sleep(4); shot("13-upright-again")
    }
}
