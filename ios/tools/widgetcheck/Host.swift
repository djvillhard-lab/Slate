import SwiftUI
import WidgetKit

// One page per case (-page N): the large, medium and small widgets at the Duo's size, and beside the small one two of
// the live scoreboard's tiles, which share the widget's look. Page 0 is DJ's screenshot of Dec 30, 2026.
@main struct Host: App {
    var body: some Scene { WindowGroup { Page(n: UserDefaults.standard.integer(forKey: "page")) } }
}

private struct Page: View {
    let n: Int
    @State private var ready = false
    @State private var fetched: SlateTonight?

    static let now = Date().timeIntervalSince1970
    static func g(_ aa: String, _ a: Int, _ ha: String, _ h: Int, _ s: String, _ d: String, _ ac: String, _ hc: String, _ lg: String = "nba", _ al: String? = nil, _ hl: String? = nil) -> SlateBoardGame {
        var x = SlateBoardGame(id: aa + ha, aa: aa, ha: ha, ac: ac, hc: hc, a: a, h: h, d: d, s: s)
        x.lg = lg.uppercased(); x.tv = "ESPN"; x.t = now + (s == "pre" ? 5400 : -7200); x.e = s == "post" ? now - 300 : nil
        x.al = "\(lg)/\(al ?? aa.lowercased()).png"; x.hl = "\(lg)/\(hl ?? ha.lowercased()).png"
        return x
    }
    static let hou = g("HOU", 105, "GS", 106, "post", "Final", "#CE1141", "#FDB927")
    static let ot = g("BOS", 128, "LAL", 131, "in", "2:41 - OT", "#007A33", "#552583")
    static let mid = g("NY", 98, "MIA", 102, "in", "0:32 - 4th", "#F58426", "#98002E")
    static let nfl = g("KC", 17, "BUF", 24, "in", "8:42 - 3rd", "#E31837", "#00338D", "nfl")
    static let nhl = g("DAL", 3, "COL", 2, "in", "11:05 - 2nd", "#006847", "#6F263D", "nhl")
    static let den = g("DEN", 0, "PHX", 0, "pre", "9:30 PM", "#0E2240", "#1D1160")
    static let mil = g("MIL", 0, "SAC", 0, "pre", "9:30 PM", "#00471B", "#5A2D81")
    static let chi = g("CHI", 0, "GB", 0, "pre", "9:30 PM", "#0B162A", "#203731", "nfl")
    // finals from earlier: they fill the rows after what's on and what's coming
    static func old(_ g: SlateBoardGame, _ hours: Double) -> SlateBoardGame { var x = g; x.t = now - hours * 3600; x.e = now - (hours - 2.5) * 3600; return x }
    static let f1 = old(g("DET", 20, "MIN", 27, "post", "Final", "#0076B6", "#4F2683", "nfl"), 4)
    static let f2 = old(g("TOR", 4, "MTL", 5, "post", "Final/OT", "#00205B", "#AF1E2D", "nhl"), 5)
    static let f3 = old(g("ATL", 101, "CLE", 119, "post", "Final", "#E03A3E", "#860038"), 6)
    static let f4 = old(hou, 7)
    // saved as just started; the check reads the real final from ESPN (105-106, Dec 30, 2026), both ways round
    static let real: [SlateBoardGame] = {
        var a = g("HOU", 0, "GS", 0, "in", "1st", "#CE1141", "#FDB927"); a.u = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=20261230"
        var b = a; b.id = "flip"; b.aa = "GS"; b.ha = "HOU"; b.ac = a.hc; b.hc = a.ac; b.al = a.hl; b.hl = a.al
        return [a, b, old(mid, 1), f1, f2]
    }()
    static let sets = [[hou], [hou, ot], [f3, ot, f1, den, f2, mil, f4], [f1, f2, f3, f4], [ot, mid, nfl, nhl, den], [ot, mid, nfl, nhl, hou, den, mil, chi], [den], real]

    var body: some View {
        let list = Self.sets[min(max(n, 0), Self.sets.count - 1)]
        let entry = TonightEntry(date: Date(), data: fetched ?? SlateTonight(date: "", at: Self.now, games: list))
        VStack(spacing: 12) {
            if ready {
                frame(entry, .systemLarge, 365, 386)
                frame(entry, .systemMedium, 365, 172)
                HStack(spacing: 12) {
                    frame(entry, .systemSmall, 172, 172)
                    VStack(spacing: 8) {
                        TonightTile(g: list[0], pillHeight: 36)
                        TonightTile(g: list[0], dark: true)
                    }
                    .frame(width: 168)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(white: 0.35))
        .ignoresSafeArea()
        .preferredColorScheme(.dark)
        .task {
            SlateLogos.fetch(Array(Set(Self.sets.joined().flatMap { [$0.al, $0.hl].compactMap { $0 } })))
            // the logos have come in (10 seconds at most), then a moment to draw, then run.sh takes the picture
            let all = Set(Self.sets.joined().flatMap { [$0.al, $0.hl].compactMap { $0 } })
            for _ in 0..<(n == 0 ? 40 : 4) where !all.allSatisfy({ SlateLogos.file($0, large: true).map { FileManager.default.fileExists(atPath: $0.path) } ?? false }) {
                try? await Task.sleep(for: .milliseconds(250))
            }
            if n == Self.sets.count - 1 { fetched = await SlateTonight.refreshed(SlateTonight(date: "2020-01-01", at: Self.now - 3600, games: Self.real), save: false) }
            ready = true
            try? await Task.sleep(for: .seconds(1))
            try? Data().write(to: URL(fileURLWithPath: "/tmp/widgetcheck-ready"))
        }
    }

    private func frame(_ e: TonightEntry, _ f: WidgetFamily, _ w: CGFloat, _ h: CGFloat) -> some View {
        TonightView(entry: e, sized: f)
            .padding(16)
            .frame(width: w, height: h)
            .background(SlateLook.card, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
    }
}
