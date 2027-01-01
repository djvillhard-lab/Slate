import Foundation

// 3.112.0: the Tonight's slate home-screen widget's games. The page sends today's slate whenever it changes (a
// "slate" message: the same game fields as the live scoreboard), the app saves it in the space it shares with the
// SlateLive extension, and the widget reads it from there. A widget can't load Slate itself, so it shows what was
// saved the last time Slate was open, and works out from the start times which games are next.
struct SlateTonight: Codable {
    var date: String            // the slate's day, "2026-11-18"
    var at: Double              // when the page sent it, seconds since 1970 (scores older than a few minutes aren't shown)
    var games: [SlateBoardGame] // the slate's games, by start time

    static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: SlateLogos.group)?.appendingPathComponent("tonight.json")
    }
    static func load() -> SlateTonight? {
        guard let f = file, let d = try? Data(contentsOf: f) else { return nil }
        return try? JSONDecoder().decode(SlateTonight.self, from: d)
    }
    // the app: save what the page sent; true when it changed (so the widget is redrawn only then)
    static func save(_ m: [String: Any]) -> Bool {
        guard let f = file, JSONSerialization.isValidJSONObject(m),
              let raw = try? JSONSerialization.data(withJSONObject: m),
              let t = try? JSONDecoder().decode(SlateTonight.self, from: raw),
              let d = try? JSONEncoder().encode(t) else { return false }
        if let old = try? Data(contentsOf: f), old == d { return false }
        return (try? d.write(to: f, options: .atomic)) != nil
    }

    // started in the last twelve hours and not known to be over
    static func unfinished(_ g: SlateBoardGame, _ now: Double) -> Bool {
        guard g.s != "post", let t = g.t, t > 0 else { return false }
        return t <= now && now - t < 12 * 3600
    }

    // the widgets: the saved slate with the scores ESPN has now, when a game on it is on. Free public scoreboards, the
    // same ones the Apple Watch app reads (u), at most six, matched by the two teams in either order (soccer is home
    // first here). A game ESPN's answer doesn't have keeps what was saved.
    static func refreshed() async -> SlateTonight? {
        guard let d = load() else { return nil }
        return await refreshed(d, save: true)
    }
    static func refreshed(_ d: SlateTonight, save: Bool) async -> SlateTonight {
        let now = Date().timeIntervalSince1970
        guard now - d.at > 60, now - d.at < 20 * 3600 else { return d }
        let on = d.games.filter { unfinished($0, now) }
        var got: [String: Score] = [:]
        for u in Set(on.compactMap { $0.u }).sorted().prefix(6) {
            guard let url = URL(string: u), url.scheme == "https", url.host == "site.api.espn.com" else { continue }
            var rq = URLRequest(url: url); rq.timeoutInterval = 8
            guard let (raw, _) = try? await URLSession.shared.data(for: rq), let b = try? JSONDecoder().decode(Board.self, from: raw) else { continue }
            for c in b.events.compactMap({ $0.competitions?.first }) {
                guard let cs = c.competitors, cs.count == 2, let x = cs[0].team?.abbreviation?.uppercased(), let y = cs[1].team?.abbreviation?.uppercased(),
                      let st = c.status?.type, let state = st.state else { continue }
                let p = Int(cs[0].score ?? "") ?? 0, q = Int(cs[1].score ?? "") ?? 0, say = st.shortDetail ?? ""
                got[x + "|" + y] = Score(a: p, h: q, d: say, s: state); got[y + "|" + x] = Score(a: q, h: p, d: say, s: state)
            }
        }
        var t = d, all = !on.isEmpty
        for i in t.games.indices where unfinished(t.games[i], now) {
            guard let x = got[t.games[i].aa.uppercased() + "|" + t.games[i].ha.uppercased()] else { all = false; continue }
            if x.s == "pre" { continue }   // a late start keeps its time
            if x.s == "post" { t.games[i].e = now }
            t.games[i].a = x.a; t.games[i].h = x.h; t.games[i].s = x.s; t.games[i].d = x.s == "post" && x.d.isEmpty ? "Final" : x.d
        }
        if all { t.at = now }   // every score is current, so they can be shown
        // kept for the next look, unless Slate has saved a newer slate in the meantime
        if save, t.games != d.games || all, let f = file, load()?.at == d.at, let raw = try? JSONEncoder().encode(t) { try? raw.write(to: f, options: .atomic) }
        return t
    }
    private struct Score { var a: Int, h: Int, d: String, s: String }
    // only the parts of ESPN's scoreboard used above
    private struct Board: Decodable {
        struct Event: Decodable { var competitions: [Comp]? }
        struct Comp: Decodable { var competitors: [Side]?; var status: Status? }
        struct Side: Decodable { var score: String?; var team: Team? }
        struct Team: Decodable { var abbreviation: String? }
        struct Status: Decodable { var type: Kind? }
        struct Kind: Decodable { var state: String?; var shortDetail: String? }
        var events: [Event]
    }
}
