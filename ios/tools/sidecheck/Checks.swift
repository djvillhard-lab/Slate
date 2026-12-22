import XCTest

// Taps the Duo's sidebar in the installed Slate app (debug build, launched with -sidebar) and saves a picture after each step.
final class Checks: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.djvillhard.slate")

    func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        try? png.write(to: URL(fileURLWithPath: "/tmp/sidecheck/\(name).png"))
        if XCUIScreen.screens.count > 1 { for (n, s) in XCUIScreen.screens.enumerated() { try? s.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/sidecheck/\(name)-screen\(n).png")) } }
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
        tap("Slate"); tap("More"); tap("Search"); shot("11-search")
        app.terminate(); app.launch(); sleep(12); shot("12-second-launch")   // the remembered menu: right shape from the start
        let feed = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Open the live feed'")).firstMatch
        if feed.waitForExistence(timeout: 5) { feed.tap(); sleep(4); shot("13-live-feed"); tap("Back") }
        // open the phone
        XCTAssertTrue(hinge(.pi), "couldn't open the phone")
        sleep(6); shot("20-open")
        XCUIDevice.shared.orientation = .landscapeLeft; sleep(6); shot("21-open-sideways")
        print(app.debugDescription.prefix(3500))
        tap("All games"); shot("22-open-all-games")
        tap("Two pages"); sleep(2); shot("23-two-pages")
        tap("Next day"); shot("24-two-pages-next-day")
        tap("Full screen"); shot("25-full")
        XCUIDevice.shared.orientation = .portrait; sleep(6); shot("26-open-upright")   // no side column: the page's own bar
        XCTAssertTrue(hinge(0), "couldn't fold the phone"); sleep(6); shot("27-folded-again")
        tap("Explore"); page("Explore"); shot("28-folded-explore")
    }

    // folds or opens the simulated iPhone Duo
    func hinge(_ angle: Double) -> Bool {
        guard let h = XCUIDevice.shared.hinge else { return false }
        var n: UInt32 = 0
        if let ps = class_copyPropertyList(type(of: h), &n) { print("HINGE", (0..<Int(n)).map { String(cString: property_getName(ps[$0])) }); free(ps) }
        guard h.responds(to: NSSelectorFromString("setAngle:")) else { return false }
        h.setValue(angle, forKey: "angle")
        return true
    }
}
