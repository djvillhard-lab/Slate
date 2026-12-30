import SwiftUI
import WidgetKit
import UserNotifications
import WebKit

// What the app knows about the page (which view is open, the theme) and the few things it can ask the page to do.
// The page side lives in index.html under "the iPhone app" (window.SlateApp and nativePost).
@MainActor
final class WebModel: ObservableObject {
    static let shared = WebModel()
    static let home = URL(string: "https://slate.djvillhard.workers.dev/")!

    @Published var view = "lineup"
    @Published var duo = false
    @Published var menuOpen = false
    @Published var back = ""   // the page's Back: "" (none), "back", or "fwd" (to today)
    @Published var stripOpen = false   // the strip menu, open (its page buttons showing) or closed
    @Published var device = ""   // Settings > Phone: "duo" or "iphone", as the page reports it
    @Published var look = "dark"
    @Published private(set) var strip = false
    @Published private(set) var webNav = false  // Three pages (3.128.0): the page draws its own bottom bar, so the app's menu button and Back step aside
    @Published private(set) var float = false   // the app's floating menu (wherever the strip isn't)
    @Published var edgeInsets = EdgeInsets()
    // Folded Duo, upright (3.226.0, DJ): iOS's clock and Wi-Fi are hidden and the app draws its own clock at the top of
    // the side column instead (iOS can't hide the Wi-Fi alone). Battery and signal go with them.
    @Published private(set) var ownClock = false
    @Published var loadError: String?
    @Published var opening = true   // the page is on its way: from the start of a load until it says "ready" (OpeningSign, RootView.swift)
    // Slate Labs, the Duo's own sidebar (SideShell.swift): what the page asked for, the lit tab, and whether it's up now
    @Published private(set) var sideSpec: SideSpec? = WebModel.savedSide()
    @Published var sideTab = "lineup"
    @Published private(set) var sideOn = false
    private var sideHeard = false   // the page has said yes or no since it loaded

    weak var webView: WKWebView?
    private var pushAsked = false
    private var pageReady = false      // the page has said "ready" (SlateApp is there to call)
    private var pendingCall: String?   // a live notification's tap to hand the page once it is

    var appVersion: String { Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "3.0" }
    // the build number TestFlight shows in brackets, e.g. 3.0 (12); Xcode Cloud stamps it on every build
    var appBuild: String { Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "" }

    // The first page load. A "-pass <code>" launch argument signs in (used by the CI screenshots).
    var startURL: URL {
        let args = ProcessInfo.processInfo.arguments
        if Self.sideTest { return Self.home }
        if let i = args.firstIndex(of: "-pass"), i + 1 < args.count {
            return URL(string: Self.home.absoluteString + "#pass=" + args[i + 1]) ?? Self.home
        }
        return Self.home
    }

    // which strip button is lit
    var activeTarget: String {
        switch view {
        case "team": return "teams"
        case "notify", "rules": return "settings"
        case "game", "best": return ""
        default: return view
        }
    }

    func js(_ source: String) {
        webView?.evaluateJavaScript(source, completionHandler: nil)
    }

    func toggleMenu() {
        menuOpen.toggle()  // flip the icon right away; the page's own report follows
        js("window.SlateApp && SlateApp.toggleMenu && SlateApp.toggleMenu()")
    }

    private var menuAnchor = CGRect.zero
    func setMenuAnchor(_ r: CGRect) {
        guard r.width > 0, abs(r.minX - menuAnchor.minX) + abs(r.minY - menuAnchor.minY) + abs(r.width - menuAnchor.width) >= 1 else { return }
        menuAnchor = r
        sendMenuAnchor()
    }
    private func sendMenuAnchor() {
        guard menuAnchor.width > 0 else { return }
        js("window.SlateApp && SlateApp.setMenuAnchor && SlateApp.setMenuAnchor(\(Int(menuAnchor.minX)), \(Int(menuAnchor.minY)), \(Int(menuAnchor.width)), \(Int(menuAnchor.height)))")
    }

    // The open Duo folds down the middle of the screen. Tell the page where that is in its own points, so its two
    // panes split exactly on the fold (iOS's side column makes the page's own guess unreliable).
    func sendFold() {
        guard let wv = webView, let scr = wv.window?.windowScene?.screen else { return }
        let mid = CGPoint(x: scr.bounds.midX, y: scr.bounds.midY)
        let p = wv.convert(mid, from: scr.coordinateSpace)
        guard p.x > 0 else { return }
        js("window.SlateApp && SlateApp.setFold && SlateApp.setFold(\(Int(p.x.rounded())))")
    }

    func goBack() {
        js("window.SlateApp && SlateApp.back && SlateApp.back()")
    }

    // A live notification's links (SlateLiveActivity.swift): #game=<id> opens that game's matchup; #watch=<channel>&gid=<id>
    // (the Lock Screen's Watch button) opens the channel's app like the slate's channel buttons. Handed to the page right
    // away if it's up, otherwise as soon as it says it's ready (a cold launch from the Lock Screen).
    func openLink(_ url: URL) {
        guard let frag = url.fragment else { return }
        var q: [String: String] = [:]
        for part in frag.split(separator: "&") {
            let kv = part.split(separator: "=", maxSplits: 1).map(String.init)
            if kv.count == 2 { q[kv[0]] = kv[1].removingPercentEncoding ?? kv[1] }
        }
        if let ch = q["watch"], !ch.isEmpty {
            pendingCall = "SlateApp.watch && SlateApp.watch(\(Self.quote(ch)), \(Self.quote(q["gid"] ?? "")))"
        } else if let id = q["game"], !id.isEmpty {
            pendingCall = "SlateApp.openGame && SlateApp.openGame(\(Self.quote(id)))"
        } else if let h = q["h"], !h.isEmpty {
            // slatedj://open#h=<ticket> (3.156.0): Safari, right after an invite's setup, logs the app in as that person
            pendingCall = "window.slateHandoff && slateHandoff(\(Self.quote(h)))"
        } else {
            return
        }
        if pageReady { runPendingCall() }
    }

    private func runPendingCall() {
        guard let call = pendingCall else { return }
        pendingCall = nil
        js("window.SlateApp && " + call)
    }

    func go(_ target: String) {
        view = target  // light the strip button right away; the page's own report follows
        js("window.SlateApp && SlateApp.go(\(Self.quote(target)))")
    }

    // the strip menu: only on a wide (Duo) screen, only while Settings > Phone is not set to iPhone, and only where
    // iOS shows its side column (folded, or open and sideways). Open and upright there's no column: iOS would put the
    // menu in a bar across the bottom, so the page's own menu button (bottom right) is used there instead.
    func refreshStrip() {
        refreshSide()
        let own = DeviceShape.isFoldedUpright && device != "iphone" && !sideOn
        if own != ownClock { ownClock = own; setStripInset(trailingInset) }
        setStrip(DeviceShape.isWideScreen && device != "iphone" && column > 0 && !sideOn)
        setFloat(!strip)
    }

    func setFloat(_ on: Bool) {
        guard on != float else { return }
        float = on
        js("window.SlateApp && SlateApp.setFloat && SlateApp.setFloat(\(on))")
    }

    func setStrip(_ on: Bool) {
        guard on != strip else { return }
        strip = on
        js("window.SlateApp && SlateApp.setStrip(\(on))")
        setStripInset(trailingInset)
    }

    private var stripInset: CGFloat = 0
    private var trailingInset: CGFloat = 0
    private var lastColumn: CGFloat = 0
    // The side column's width as the app lays out by. With the status bar hidden (ownClock), iOS may stop reporting the
    // column; the app then keeps the width it last saw (84 points before it ever saw one), so nothing on the page moves.
    @Published private(set) var column: CGFloat = 0
    // the width of iOS's column on the right edge (Duo): the page keeps its buttons clear of it, strip or not
    func setStripInset(_ measured: CGFloat) {
        let raw = sideOn ? 0 : measured   // with the sidebar up the page is beside the column, so nothing covers it
        trailingInset = raw
        if raw >= 1 && DeviceShape.isFoldedUpright { lastColumn = raw }
        let w = raw < 1 && ownClock ? (lastColumn > 0 ? lastColumn : 84) : raw
        let changed = abs(w - column) >= 1
        column = w
        if changed { refreshStrip() }
        let v = w
        guard abs(v - stripInset) >= 1 else { return }
        stripInset = v
        js("window.SlateApp && SlateApp.setInset && SlateApp.setInset(\(Int(v.rounded())))")
    }

    // ---- the Duo's own sidebar (Slate Labs) ----
    static var sideTest: Bool {
        #if DEBUG
        return ProcessInfo.processInfo.arguments.contains("-sidebar")
        #else
        return false
        #endif
    }
    // told to the page at the start: this build can draw the sidebar (its bars need iOS 27.1)
    static var sidebarFlag: String {
        guard #available(iOS 27.1, *) else { return "false" }
        return sideTest ? "'test'" : "true"
    }
    private static let sideKey = "slate-side"
    // the last menu, kept so a launch starts in the right shape instead of switching once the page is up
    private static func savedSide() -> SideSpec? {
        guard let d = UserDefaults.standard.data(forKey: sideKey),
              let m = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return nil }
        return SideSpec(m)
    }
    private func setSide(_ s: SideSpec?, raw: [String: Any]) {
        if s != sideSpec {
            sideSpec = s
            if s != nil, let d = try? JSONSerialization.data(withJSONObject: raw) { UserDefaults.standard.set(d, forKey: Self.sideKey) }
            else { UserDefaults.standard.removeObject(forKey: Self.sideKey) }
        }
        if let s, !s.sel.isEmpty, s.sel != sideTab { sideTab = s.sel }
        refreshStrip()
    }
    private func refreshSide() {
        var on = false
        if #available(iOS 27.1, *) { on = sideSpec != nil && DeviceShape.hasSideColumn && device != "iphone" }
        guard on != sideOn else { return }
        sideOn = on
        stripOpen = false
        js("window.SlateApp && SlateApp.setSidebar && SlateApp.setSidebar(\(on))")
        setStripInset(on ? 0 : trailingInset)
        Task { @MainActor in try? await Task.sleep(for: .milliseconds(400)); self.sendFold() }
    }
    // a page that never mentions the sidebar (an older web version) can't work it: go back to the plain screen
    private func awaitSide() {
        sideHeard = false
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(10))
            if !self.sideHeard && self.sideSpec != nil { self.setSide(nil, raw: [:]) }
        }
    }
    func side(_ action: String) {
        js("window.SlateApp && SlateApp.side && SlateApp.side(\(Self.quote(action)))")
    }

    func reload() {
        loadError = nil
        if let wv = webView {
            if wv.url == nil { wv.load(URLRequest(url: startURL)) } else { wv.reload() }
        }
    }

    // a live notification swiped away: the slate's switch for it turns off (3.27.0)
    func liveGone(_ id: String) {
        js("window.SlateApp && SlateApp.liveGone && SlateApp.liveGone(\(WebModel.quote(id)))")
    }

    // ---- messages from the page ----
    func handle(_ body: Any) {
        guard let m = body as? [String: Any], let t = m["t"] as? String else { return }
        switch t {
        case "ready":
            loadError = nil
            opening = false
            pageReady = true
            webNav = false  // a fresh page says again whether it draws the bar
            js("window.SlateApp && SlateApp.setStrip(\(strip)); window.SlateApp && SlateApp.setInset && SlateApp.setInset(\(Int(stripInset.rounded()))); window.SlateApp && SlateApp.setFloat && SlateApp.setFloat(\(float)); window.SlateApp && SlateApp.setSidebar && SlateApp.setSidebar(\(sideOn))")
            awaitSide()
            sendMenuAnchor()
            sendFold()
            LiveActivities.shared.reportShowing()
            runPendingCall()
        case "nav":
            let on = m["web"] as? Bool ?? false
            if on != webNav { webNav = on; if on { stripOpen = false } }
        case "side":
            sideHeard = true
            setSide(SideSpec(m), raw: m)
        case "state":
            if let v = m["view"] as? String { view = v }
            if let l = m["look"] as? String { look = l }
            if let d = m["duo"] as? Bool { duo = d }
            if let mo = m["menuOpen"] as? Bool { menuOpen = mo }
            back = m["back"] as? String ?? ""
            if let dv = m["device"] as? String, dv != device { device = dv; refreshStrip() }
        case "push-status":
            pushStatus()
        case "pass":
            if let p = m["pass"] as? String { LiveActivities.shared.pass = p }
        case "nopass":
            // 3.268.3: the page lost its saved passcode (iOS can wipe a web view's data). Hand back the Keychain copy, once
            // per launch on the page's side; Log out and a wrong passcode clear that copy first (db-shim.js forgetInApp).
            let p = LiveActivities.shared.pass
            if p.count >= 8 { js("window.__slateRestorePass && __slateRestorePass(\(Self.quote(p)))") }
        case "live":
            // a live notification switched on or off on the slate: put it up or take it down right away (3.24.0)
            LiveActivities.shared.fromPage(m)
        case "logos":
            // 3.67.0: the day's team logos, saved for live notifications to draw (SlateLogos)
            if let segs = m["segs"] as? [String] { SlateLogos.fetch(segs) }
        case "slate":
            // 3.112.0: today's slate for the Tonight's slate widget (SlateTonight); redrawn only when it changed
            if SlateTonight.save(m) {
                WidgetCenter.shared.reloadTimelines(ofKind: "SlateTonight")
                WidgetCenter.shared.reloadTimelines(ofKind: "SlateLock")   // 3.120.0: the Lock Screen widgets
                WatchLink.shared.send()                                    // 3.120.0: the Apple Watch app
            }
        case "push-request":
            pushAsked = true
            requestPush()
        case "open":
            // a link the page opens in another app (the Watch button's YouTube TV, a streaming app)
            if let u = m["url"] as? String, let url = URL(string: u), url.scheme == "https" { UIApplication.shared.open(url) }
        case "auth":
            // 3.120.0: Google sign-in in Apple's sign-in sheet instead of Safari (SignIn.swift)
            if let u = m["url"] as? String, let url = URL(string: u), url.scheme == "https", url.host?.lowercased() == Self.home.host?.lowercased() {
                SlateSignIn.shared.web(url) { [weak self] ok in self?.js("window.__slateAuthCb && __slateAuthCb(\(ok))") }
            }
        case "apple":
            // 3.120.0: Sign in with Apple; the page sends Apple's token on to the server
            SlateSignIn.shared.apple { [weak self] token, nonce, err in
                self?.js("window.__slateAppleCb && __slateAppleCb(\(Self.quote(token ?? "")), \(Self.quote(nonce ?? "")), \(Self.quote(err ?? "")))")
            }
        default:
            break
        }
    }

    // ---- push alerts (Apple's push service) ----
    private func pushStatus() {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let status = settings.authorizationStatus
            Task { @MainActor in
                switch status {
                case .authorized, .provisional, .ephemeral:
                    self.js("window.SlateApp && SlateApp.onPushStatus('granted')")
                    UIApplication.shared.registerForRemoteNotifications()  // refreshes the token, which the page re-saves quietly
                case .denied:
                    self.js("window.SlateApp && SlateApp.onPushStatus('denied')")
                default:
                    self.js("window.SlateApp && SlateApp.onPushStatus('default')")
                }
            }
        }
    }

    private func requestPush() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            Task { @MainActor in
                if granted {
                    UIApplication.shared.registerForRemoteNotifications()
                } else {
                    self.js("window.SlateApp && SlateApp.onPushStatus('denied'); SlateApp.onPushError()")
                }
            }
        }
    }

    func pushTokenArrived(_ token: String) {
        #if DEBUG
        let env = "sandbox"      // builds run from Xcode talk to Apple's test push server
        #else
        let env = "production"   // TestFlight and App Store builds
        #endif
        js("window.SlateApp && SlateApp.onPushToken(\(Self.quote(token)), \(Self.quote(env)))")
    }

    func pushFailed() {
        js("window.SlateApp && SlateApp.onPushError()")
    }

    static func quote(_ s: String) -> String {
        let data = try? JSONSerialization.data(withJSONObject: [s])
        let arr = data.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        return String(arr.dropFirst().dropLast())
    }
}
