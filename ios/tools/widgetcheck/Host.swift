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
    static let sets = [[hou], [hou, ot], [ot, mid, den], [ot, mid, nfl, den], [ot, mid, nfl, nhl, den], [ot, mid, nfl, nhl, hou, den, mil, chi], [den], [nfl, den]]

    var body: some View {
        let list = Self.sets[min(max(n, 0), Self.sets.count - 1)]
        let entry = TonightEntry(date: Date(), data: SlateTonight(date: "", at: Self.now, games: list))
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
