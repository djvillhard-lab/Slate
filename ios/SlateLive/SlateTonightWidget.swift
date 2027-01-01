import SwiftUI
import WidgetKit

// 3.112.0, the Tonight's slate widget (home screen, small and medium; 3.113.0 adds large, up to eight): the next three games on today's slate,
// then finished ones, each with its start time and channel, or the score and clock while it's on. It reads the slate
// the app saved the last time Slate was open (SlateTonight). A score older than 20 minutes isn't shown (the game just
// says Live), and a game that started more than four hours ago counts as over. Tap a game (medium) for its matchup.
struct SlateTonightWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SlateTonight", provider: TonightProvider()) { entry in
            TonightView(entry: entry)
        }
        .configurationDisplayName("Tonight's slate")
        .description("The next games on your slate, with times and channels.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct TonightEntry: TimelineEntry {
    let date: Date
    let data: SlateTonight?
}

struct TonightProvider: TimelineProvider {
    func placeholder(in context: Context) -> TonightEntry { TonightEntry(date: Date(), data: nil) }

    func getSnapshot(in context: Context, completion: @escaping (TonightEntry) -> Void) {
        completion(TonightEntry(date: Date(), data: SlateTonight.load()))
    }

    // a fresh look every 15 minutes for the next six hours, so games move from "7:30 PM" to Live as the evening goes,
    // even with Slate closed; Slate redraws it whenever the slate changes. Scores of games that are on come from ESPN
    // first (DJ, Dec 31: the widgets stay full, so a game that ended with Slate closed needs its final score), and iOS is
    // asked for another look 20 minutes later while a game is on, or 20 minutes into the next one.
    func getTimeline(in context: Context, completion: @escaping (Timeline<TonightEntry>) -> Void) {
        Task {
            let data = await SlateTonight.refreshed(), now = Date(), n = now.timeIntervalSince1970
            let starts = (data?.games ?? []).filter { $0.s == "pre" }.compactMap { $0.t }.filter { $0 > n && $0 < n + 6 * 3600 }
            let dates = (0..<24).map { now.addingTimeInterval(Double($0) * 900) } + starts.map { Date(timeIntervalSince1970: $0) }
            let entries = Set(dates).sorted().map { TonightEntry(date: $0, data: data) }
            let on = data?.games.contains { SlateTonight.unfinished($0, n) } ?? false
            let again = on ? now.addingTimeInterval(20 * 60) : starts.min().map { Date(timeIntervalSince1970: $0 + 20 * 60) }
            let policy: TimelineReloadPolicy = again.map { TimelineReloadPolicy.after($0) } ?? .atEnd
            completion(Timeline(entries: entries, policy: policy))
        }
    }
}

enum TonightLook {
    // the next games at this moment: live ones (and finals from the last 30 minutes, 3.113.0) first, then by start
    // time. Then the other finals, newest first, so the widget stays full (DJ, Dec 31). A game that started more than
    // four hours ago and has no recent score is left out: nobody can say whether it's over.
    static func next(_ d: SlateTonight?, at now: Date, count: Int = 3) -> [SlateBoardGame] {
        guard let d, now.timeIntervalSince1970 - d.at < 20 * 3600 else { return [] }
        let n = now.timeIntervalSince1970
        let left = d.games.filter { g in
            if g.s == "post" { return recentFinal(g, now) }
            if let t = g.t, t > 0, n - t > 4 * 3600 { return g.s == "in" && fresh(d, now) }
            return true
        }
        let done = d.games.filter { $0.s == "post" && !recentFinal($0, now) }.sorted { ($0.t ?? 0) > ($1.t ?? 0) }
        return (left.sorted { p, q in
            let lp = started(p, now), lq = started(q, now)
            if lp != lq { return lp }
            // 3.120.0 (DJ): several live at once: the one higher on your slate (your teams, the best games) first
            if lp, (p.r ?? 99) != (q.r ?? 99) { return (p.r ?? 99) < (q.r ?? 99) }
            return (p.t ?? 0) < (q.t ?? 0)
        } + done).prefix(count).map { $0 }
    }

    // a game that ended in the last 30 minutes keeps its place by the live ones
    static func recentFinal(_ g: SlateBoardGame, _ now: Date) -> Bool {
        guard g.s == "post", let e = g.e, e > 0 else { return false }
        let ago = now.timeIntervalSince1970 - e   // below zero: the page's way of keeping it on apps before this one
        return ago > -60 && ago < 30 * 60
    }

    static func started(_ g: SlateBoardGame, _ now: Date) -> Bool {
        g.s == "in" || (g.t.map { $0 > 0 && $0 <= now.timeIntervalSince1970 } ?? false)
    }

    // the score is shown only while it's recent; otherwise just "Live"
    static func fresh(_ d: SlateTonight?, _ now: Date) -> Bool {
        guard let d else { return false }
        return now.timeIntervalSince1970 - d.at < 20 * 60
    }

    // the next morning (from 5 AM), with the new day's slate not loaded yet: last night's finals under their own name
    static func title(_ d: SlateTonight?, _ now: Date) -> String {
        guard let d, !d.date.isEmpty, Calendar.current.component(.hour, from: now) >= 5 else { return "TONIGHT'S SLATE" }
        let c = Calendar.current.dateComponents([.year, .month, .day], from: now)
        return d.date < String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0) ? "LAST SLATE" : "TONIGHT'S SLATE"
    }

    // a game for the large size's tile: the score while it's recent; a game that has started without a recent score
    // shows "Live" and its channel in place of the start time (never a stale or made-up score)
    static func tile(_ g: SlateBoardGame, now: Date, fresh: Bool) -> SlateBoardGame {
        var t = g
        if g.s == "post" || (g.s == "in" && fresh) { return t }
        if started(g, now) { t.s = "pre"; t.d = "Live"; return t }
        if g.s == "pre" { t.d = time(g) }
        return t
    }

    static func time(_ g: SlateBoardGame) -> String {
        guard let t = g.t, t > 0 else { return g.d }
        return Date(timeIntervalSince1970: t).formatted(date: .omitted, time: .shortened)
    }
}

struct TonightView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TonightEntry
    var sized: WidgetFamily? = nil   // only ios/tools/widgetcheck sets it, to draw every size outside a widget

    var body: some View {
        let family = sized ?? self.family
        let large = family == .systemLarge
        // 3.113.0 (DJ): the large size fits up to eight games; with four or fewer each one gets the full width
        let list = TonightLook.next(entry.data, at: entry.date, count: large ? 8 : 3)
        let fresh = TonightLook.fresh(entry.data, entry.date)
        let small = family == .systemSmall
        let left = large ? TonightLook.next(entry.data, at: entry.date, count: 99).filter { $0.s != "post" }.count : 0
        VStack(alignment: .leading, spacing: small ? 6 : 7) {
            HStack(spacing: 5) {
                SlateMark(size: 15)   // 3.113.0 (DJ): the Slate axe-hammer by the title
                    .widgetAccentable()   // 3.128.0: takes the Home Screen's tint in the tinted style
                Text(TonightLook.title(entry.data, entry.date))
                    .font(SlateLook.bold(11))
                    .foregroundStyle(SlateLook.muted)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if large && left > 0 {
                    Text(left == 1 ? "1 game left" : "\(left) games left")
                        .font(SlateLook.semi(11))
                        .foregroundStyle(SlateLook.muted)
                        .lineLimit(1)
                }
            }
            if list.isEmpty {
                Spacer(minLength: 0)
                Text(entry.data == nil ? "Open Slate to load tonight's games." : "No more games on tonight's slate.")
                    .font(SlateLook.semi(13))
                    .foregroundStyle(SlateLook.ink)
                    .lineLimit(3)
                Spacer(minLength: 0)
            } else if large {
                // 3.113.0 (DJ): the large size in the live notifications' new look, 8 games in 2 columns of 4: each team
                // a slanted pill of its color with its logo and score, the clock or start time under them
                // DJ: no empty space under it, so the rows share the widget's whole height. Up to four games
                // take the full width, one to a row, and grow with the room; five to eight sit two to a row, and with
                // five or seven the first one has a row to itself.
                let cols = list.count > 4 ? 2 : 1, alone = cols == 2 && list.count % 2 == 1
                VStack(spacing: 10) {
                    ForEach(0..<((list.count + cols - 1) / cols), id: \.self) { r in
                        HStack(spacing: 10) {
                            if alone && r == 0 {
                                tile(list[0], fresh, TileLook.large(4))
                            } else {
                                ForEach(0..<cols, id: \.self) { c in tile(list[r * cols + c - (alone ? 1 : 0)], fresh, TileLook.large(list.count)) }
                            }
                        }
                        .frame(maxHeight: .infinity)
                    }
                }
                .frame(maxHeight: .infinity)
            } else if !small && list.count < 3 {
                // the medium size with one or two games left: the large size's tiles, filling the widget
                HStack(spacing: 10) {
                    ForEach(list, id: \.id) { g in tile(g, fresh, TileLook.medium(list.count)) }
                }
                .frame(maxHeight: .infinity)
            } else if small && list.count < 3 {
                // the small size with one or two games: the same tiles (a tap anywhere opens the slate)
                VStack(spacing: 6) {
                    ForEach(list, id: \.id) { g in
                        TonightTile(g: TonightLook.tile(g, now: entry.date, fresh: fresh), fill: true, look: list.count == 1 ? TileLook.medium(2) : TileLook())
                    }
                }
                .frame(maxHeight: .infinity)
            } else {
                // three rows share the height
                ForEach(list, id: \.id) { g in
                    if small {
                        TonightSmallRow(g: g, now: entry.date, fresh: fresh).frame(maxHeight: .infinity)
                    } else {
                        Link(destination: SlateLook.gameURL(g.id)) { TonightRow(g: g, now: entry.date, fresh: fresh) }.frame(maxHeight: .infinity)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .foregroundStyle(SlateLook.ink)
        .containerBackground(SlateLook.card, for: .widget)
        .widgetURL(small ? SlateLook.slateURL : nil)
    }

    private func tile(_ g: SlateBoardGame, _ fresh: Bool, _ look: TileLook) -> some View {
        Link(destination: SlateLook.gameURL(g.id)) {
            TonightTile(g: TonightLook.tile(g, now: entry.date, fresh: fresh), fill: true, league: true, look: look)
        }
    }
}

// how big a tile's logo and score are; stacked puts the logo over the score (tall pills)
struct TileLook {
    var logo: CGFloat = 26
    var num: CGFloat = 26
    var stacked = false
    var big: Bool { num > 26 }   // bigger than the two-to-a-row tile: a larger clock and start time under it too

    static func large(_ games: Int) -> TileLook {
        switch games {
        case 1: return TileLook(logo: 84, num: 64, stacked: true)
        case 2: return TileLook(logo: 52, num: 44)
        case 3: return TileLook(logo: 46, num: 42)
        case 4: return TileLook(logo: 38, num: 36)
        default: return TileLook()
        }
    }
    static func medium(_ games: Int) -> TileLook {
        games == 1 ? TileLook(logo: 54, num: 46) : TileLook(logo: 38, num: 34, stacked: true)
    }
}

// 3.121.9 (DJ): the game's league as a small muted tag ("CBB", "NBA"), the same short names News uses; the page sends
// them in lg (3.120.0). A long name (a league without a short tag) is left out rather than squeezed in.
struct LeagueTag: View {
    let g: SlateBoardGame
    @Environment(\.widgetRenderingMode) var mode   // 3.128.0: see-through in the clear and tinted styles
    var body: some View {
        let t = (g.lg ?? "").trimmingCharacters(in: .whitespaces).uppercased()
        if !t.isEmpty && t.count <= 5 {
            Text(t)
                .font(SlateLook.bold(9))
                .foregroundStyle(SlateLook.muted)
                .lineLimit(1)
                .fixedSize()
                .padding(.horizontal, 4)
                .frame(height: 14)
                .background(RoundedRectangle(cornerRadius: 3, style: .continuous).fill(mode == .fullColor ? SlateLook.raise : Color.white.opacity(0.14)))
        }
    }
}

// medium: away logo and abbreviation, the score (or "at"), home; on the right the time and channel, or the clock
private struct TonightRow: View {
    let g: SlateBoardGame
    let now: Date
    let fresh: Bool

    var body: some View {
        let on = TonightLook.started(g, now), score = g.s == "post" || (on && fresh && g.s == "in")
        HStack(spacing: 6) {
            Rectangle().fill(SlateLook.visible(SlateLook.panelHex(g.ac, g.ax))).frame(width: 3, height: 26)
            Chip(abbr: g.aa, color: g.ac, alt: g.ax, width: 22, height: 22, size: 9, stripe: 2, radius: 3, logo: g.al)
            Text(score ? "\(g.aa) \(g.a)" : g.aa).font(SlateLook.bold(14)).lineLimit(1)
            Text(score ? "–" : "at").font(SlateLook.semi(12)).foregroundStyle(SlateLook.muted)
            Text(score ? "\(g.h) \(g.ha)" : g.ha).font(SlateLook.bold(14)).lineLimit(1)
            Chip(abbr: g.ha, color: g.hc, alt: g.hx, width: 22, height: 22, size: 9, stripe: 2, radius: 3, logo: g.hl)
            Spacer(minLength: 4)
            TonightStatus(g: g, on: on, score: score)
        }
        .minimumScaleFactor(0.8)
        .frame(height: 28)
    }
}

// small: both logos, then the time (or Live) and the channel under it
private struct TonightSmallRow: View {
    let g: SlateBoardGame
    let now: Date
    let fresh: Bool

    var body: some View {
        let on = TonightLook.started(g, now), score = g.s == "post" || (on && fresh && g.s == "in")
        HStack(spacing: 4) {
            Chip(abbr: g.aa, color: g.ac, alt: g.ax, width: 20, height: 20, size: 8, stripe: 2, radius: 3, logo: g.al)
            if score { Text("\(g.a)–\(g.h)").font(SlateLook.num(15)).lineLimit(1).minimumScaleFactor(0.7) }   // "128–131" beside a Live tag
            Chip(abbr: g.ha, color: g.hc, alt: g.hx, width: 20, height: 20, size: 8, stripe: 2, radius: 3, logo: g.hl)
            Spacer(minLength: 2)
            TonightStatus(g: g, on: on, score: false, compact: true)
        }
        .frame(height: 30)
    }
}

private struct TonightStatus: View {
    let g: SlateBoardGame
    let on: Bool
    let score: Bool
    var compact = false

    var body: some View {
        VStack(alignment: .trailing, spacing: 0) {
            if on {
                ClockTag(text: g.s == "post" ? "Final" : score ? BoardLook.clock(g) : "Live", live: g.s != "post", size: compact ? 11 : 12, height: compact ? 16 : 18)
            } else {
                Text(TonightLook.time(g))
                    .font(SlateLook.num(compact ? 14 : 16))
                    .lineLimit(1)
            }
            if let tv = g.tv, !tv.isEmpty, g.s != "post" {
                Text(tv)
                    .font(SlateLook.semi(compact ? 10 : 11))
                    .foregroundStyle(SlateLook.muted)
                    .lineLimit(1)
            }
        }
        .minimumScaleFactor(0.7)
    }
}

// 3.113.0: the pills' inner edges lean the same way by the same 10 points everywhere, so the gap between a game's
// two pills is an even slanted stripe and every tile's slant lines up with the others (DJ: the slants should match)
struct LeanShape: Shape {
    let left: Bool
    var lean: CGFloat = 10
    func path(in r: CGRect) -> Path {
        var p = Path()
        if left {
            p.move(to: CGPoint(x: r.minX, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX - lean, y: r.maxY)); p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
        } else {
            p.move(to: CGPoint(x: r.minX + lean, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX, y: r.maxY)); p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
        }
        p.closeSubpath()
        return p
    }
}

// one game on the large widget and (3.113.0, DJ) the Board live notification, in the live notifications' look: away and home pills side by side (logo and score,
// the score toward the middle; before the start, the team's abbreviation), and under them the clock tag (red while
// it's on), "Final", or the start time and channel
struct TonightTile: View {
    let g: SlateBoardGame
    var dark = false   // the Dynamic Island: a little smaller, on black
    var pillHeight: CGFloat? = nil   // 3.113.0: the Board's Lock Screen, under its header
    var fill = false   // 3.113.0: the large widget, where the pills grow to fill the row
    var league = false   // 3.121.9 (DJ): the large widget, a small league tag ("CBB") before the time
    var look = TileLook()   // the Home Screen widget with a few games: a bigger logo and score
    // 3.128.0: in iOS's clear and tinted Home Screen styles the team-color pills become even see-through glass tiles
    // (the system would flatten the colors anyway, and the scores must stay readable on them)
    @Environment(\.widgetRenderingMode) var mode

    var body: some View {
        let pre = BoardLook.pre(g), live = g.s == "in", fin = g.s == "post"
        let line: CGFloat = look.big ? 13 : 11, lineH: CGFloat = look.big ? 18 : 16
        VStack(spacing: 5) {
            HStack(spacing: 3) {
                pill(abbr: g.aa, color: g.ac, alt: g.ax, logo: g.al, score: pre ? nil : g.a, other: g.h, left: true, fin: fin, live: live)
                pill(abbr: g.ha, color: g.hc, alt: g.hx, logo: g.hl, score: pre ? nil : g.h, other: g.a, left: false, fin: fin, live: live)
            }
            .frame(minHeight: fill ? 42 : nil, idealHeight: fill ? 42 : nil, maxHeight: fill ? .infinity : nil)
            .frame(height: fill ? nil : pillHeight ?? (dark ? 38 : 42))
            if pre && g.d != "Live" {
                HStack(spacing: 5) {
                    if league { LeagueTag(g: g) }
                    Text([g.d, g.tv ?? ""].filter { !$0.isEmpty }.joined(separator: " · "))
                        .font(SlateLook.semi(line))
                        .foregroundStyle(SlateLook.muted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
                .frame(height: lineH)
            } else {
                HStack(spacing: 5) {
                    if league { LeagueTag(g: g) }
                    ClockTag(text: pre ? "Live" : BoardLook.clock(g), live: live || pre, size: line, height: lineH, fill: dark ? Color.white.opacity(0.1) : SlateLook.raise)
                    if pre, let tv = g.tv, !tv.isEmpty {
                        Text(tv).font(SlateLook.semi(line)).foregroundStyle(SlateLook.muted).lineLimit(1)
                    }
                }
            }
        }
        .foregroundStyle(SlateLook.ink)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(BoardLook.spoken(g)))
    }

    private func pill(abbr: String, color: String, alt: String?, logo: String?, score: Int?, other: Int, left: Bool, fin: Bool, live: Bool) -> some View {
        let c = Color(slateHex: SlateLook.panelHex(color, alt), fallback: SlateLook.raise)
        let behind = score.map { $0 < other } ?? false
        // a score in the hundreds needs the room: beside it the logo and digits are smaller, the same on both sides
        // (Dec 30, DJ's widget cut Rockets-Warriors to "1…")
        let wide = !look.big && !look.stacked && score != nil && max(score ?? 0, other) >= 100
        let size: CGFloat = wide ? 22 : dark ? 24 : look.num, mark: CGFloat = wide ? 20 : look.logo
        let row = look.stacked ? AnyLayout(VStackLayout(spacing: 4)) : AnyLayout(HStackLayout(spacing: wide ? 3 : 5))
        let edge: CGFloat = wide ? 5 : look.big ? 10 : 6, lean: CGFloat = wide ? 11 : look.big ? 14 : 12
        return row {
            if left || look.stacked { badge(abbr: abbr, color: color, alt: alt, logo: logo, size: mark) }
            if let score {
                Text("\(score)")
                    .font(SlateLook.num(size))
                    // DJ (Nov 27): never grayed while the game is on; the losing side dims only after the final (below)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            } else {
                Text(abbr).font(SlateLook.bold(look.big ? look.num * 0.5 : 12)).lineLimit(1).minimumScaleFactor(0.6)
            }
            if !left && !look.stacked { badge(abbr: abbr, color: color, alt: alt, logo: logo, size: mark) }
        }
        .padding(EdgeInsets(top: 0, leading: left ? edge : lean, bottom: 0, trailing: left ? lean : edge))
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: look.stacked ? .center : left ? .leading : .trailing)
        .background(
            LeanShape(left: left)
                .fill(mode == .fullColor
                      ? AnyShapeStyle(LinearGradient(colors: [c.opacity(0.62), c.opacity(0.3)], startPoint: left ? .leading : .trailing, endPoint: left ? .trailing : .leading))
                      : AnyShapeStyle(Color.white.opacity(0.14)))
        )
        .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
        .opacity(fin && behind ? 0.6 : 1)
    }

    @ViewBuilder
    private func badge(abbr: String, color: String, alt: String?, logo: String?, size: CGFloat) -> some View {
        if SlateLogos.image(logo) != nil {
            Chip(abbr: abbr, color: color, alt: alt, width: size, height: size, logo: logo, large: size > 26)
        } else {
            Chip(abbr: abbr, color: color, alt: alt, width: size, height: size * 16 / 26, size: size * 8 / 26, stripe: 2, radius: 3, logo: logo)
        }
    }
}
