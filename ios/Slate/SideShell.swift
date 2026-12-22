import SwiftUI
import WebKit

// Slate Labs: the iPhone Duo's own sidebar (DJ, Dec 22, 2026: "B: pages and day arrows").
// Slate's buttons as Apple's bars: a TabView for the pages and a toolbar for the rest. iOS itself puts both in the Duo's
// side column when the phone is folded or open sideways, and the page sits beside the column instead of under it.
// The website holds the one menu: it sends what to show ({ t: "side", … }, src/app/291-duo-sidebar.js) and this draws
// exactly that, so a new page or button there needs no new build. RootView shows this only while the page asks for it
// and iOS has a side column; otherwise it shows the page the way it always has.

// what the page told the app to show
struct SideSpec: Equatable {
    struct Item: Equatable, Identifiable {
        let id: String, title: String, icon: String
        init?(_ v: Any) {
            guard let m = v as? [String: Any], let id = m["id"] as? String, !id.isEmpty, id.count <= 24,
                  id.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }) else { return nil }
            self.id = id
            title = String((m["title"] as? String ?? id).prefix(40))
            icon = String((m["icon"] as? String ?? "circle").prefix(60))
        }
        static func list(_ v: Any?, max: Int) -> [Item] {
            var seen = Set<String>()
            return Array(((v as? [Any]) ?? []).compactMap(Item.init).filter { seen.insert($0.id).inserted }.prefix(max))
        }
    }
    struct Day: Equatable {
        let iso: String, top: String, num: String, label: String, today: Bool
        init?(_ v: Any?) {
            guard let m = v as? [String: Any], let iso = m["iso"] as? String, SideSpec.date(iso) != nil else { return nil }
            self.iso = iso
            top = String((m["top"] as? String ?? "").prefix(4))
            num = String((m["num"] as? String ?? "").prefix(2))
            label = String((m["label"] as? String ?? "").prefix(40))
            today = m["today"] as? Bool ?? true
        }
    }
    let tabs: [Item], more: [Item], tools: [Item], menu: [Item]
    let sel: String, cur: String, back: String
    let day: Day?

    // nil when the page has the sidebar off, or sent something that isn't a menu
    init?(_ m: [String: Any]) {
        guard m["on"] as? Bool == true else { return nil }
        tabs = Item.list(m["tabs"], max: 4)
        more = Item.list(m["more"], max: 12)
        tools = Item.list(m["tools"], max: 4)
        menu = Item.list(m["menu"], max: 12)
        guard tabs.count >= 2 else { return nil }
        sel = m["sel"] as? String ?? ""
        cur = m["cur"] as? String ?? ""
        back = String((m["back"] as? String ?? "").prefix(24))
        day = Day(m["day"])
    }

    static func date(_ iso: String) -> Date? { iso.count == 10 ? formatter.date(from: iso) : nil }
    static func iso(_ d: Date) -> String { formatter.string(from: d) }
    private static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
}

@available(iOS 27.1, *)
struct SideShell: View {
    @ObservedObject var model: WebModel
    let spec: SideSpec
    @State private var moreOpen = false
    @State private var calendarOpen = false

    private static let moreTab = "more"
    private var accent: Color { model.look == "light" ? Color(red: 0, green: 0x48 / 255, blue: 0x28 / 255) : Color.accentColor }

    var body: some View {
        TabView(selection: selection) {
            ForEach(spec.tabs) { t in
                Tab(value: t.id) { page(t.id) } label: { Label { Text(t.title) } icon: { SideIcon.image(t.icon) } }
            }
            if !spec.more.isEmpty {
                // a grid, not an ellipsis: iOS uses the ellipsis for the toolbar's own menu
                Tab("More pages", systemImage: "square.grid.2x2", value: Self.moreTab) { page(Self.moreTab) }
            }
        }
        .tint(accent)
        .sheet(isPresented: $moreOpen) { MorePages(spec: spec) { id in moreOpen = false; model.side("more:" + id) } }
        .sheet(isPresented: $calendarOpen) {
            DayPicker(date: spec.day.flatMap { SideSpec.date($0.iso) } ?? Date()) { d in
                calendarOpen = false
                if let d { model.side("day:" + SideSpec.iso(d)) }
            }
        }
    }

    // The page says which tab is lit; a page you opened (a matchup, Settings) keeps the last one. More pages opens its
    // list and leaves the page where it is until one is picked.
    private var selection: Binding<String> {
        Binding(get: { model.sideTab }, set: { id in
            if id == Self.moreTab { moreOpen = true; return }
            model.sideTab = id
            model.side("tab:" + id)
        })
    }

    private func page(_ id: String) -> some View {
        NavigationStack {
            ZStack {
                Color.slateBackground(model.look).ignoresSafeArea()
                SideWebSlot(model: model, active: model.sideTab == id)
                    .ignoresSafeArea(.container, edges: [.top, .bottom])
                    .ignoresSafeArea(.keyboard)
                if let err = model.loadError { OfflineView(message: err) { model.reload() } }
            }
            .toolbar { bar }
            .toolbarBackground(.hidden, for: .navigationBar)
            .toolbarVerticalCompressionBehavior(.prefersTabBar)
        }
    }

    @ToolbarContentBuilder private var bar: some ToolbarContent {
        if !spec.back.isEmpty {
            ToolbarItem(placement: .cancellationAction) {
                Button { model.side("back") } label: { Label(spec.back, systemImage: "chevron.left") }.tint(.primary)
            }
        }
        if let d = spec.day {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button { model.side("day:prev") } label: { Label("Previous day", systemImage: "chevron.left") }.tint(.primary)
                // the day itself: one tap back to today, or the calendar when it is today already
                Button { if d.today { calendarOpen = true } else { model.side("day:today") } } label: {
                    VStack(spacing: -1) {
                        Text(d.top).font(.system(size: 11, weight: .bold))
                        Text(d.num).font(.system(size: 18, weight: .heavy))
                    }
                    .foregroundStyle(d.today ? Color.primary : accent)   // green once you're off today: a tap comes back
                    .frame(minWidth: 30)
                }
                .accessibilityLabel(d.label)
                .accessibilityHint(d.today ? "Pick a date" : "Back to today")
                Button { model.side("day:next") } label: { Label("Next day", systemImage: "chevron.right") }.tint(.primary)
            }
            .axisBehavior(.verticalPreferred)
            .visibilityPriority(.high)
            ToolbarSpacer(.fixed, placement: .topBarTrailing)
        }
        if spec.tools.count > 0 { tool(0) }
        if spec.tools.count > 1 { ToolbarSpacer(.fixed, placement: .topBarTrailing); tool(1) }
        if spec.tools.count > 2 { ToolbarSpacer(.fixed, placement: .topBarTrailing); tool(2) }
        ToolbarOverflowMenu {
            ForEach(spec.menu) { i in
                Button { model.side("menu:" + i.id) } label: { Label { Text(i.title) } icon: { SideIcon.image(i.icon) } }
            }
        }
    }

    private func tool(_ n: Int) -> some ToolbarContent {
        let i = spec.tools[n]
        return ToolbarItem(placement: .topBarTrailing) {
            Button { model.side("tool:" + i.id) } label: { Label { Text(i.title) } icon: { SideIcon.image(i.icon) } }.tint(.primary)
        }
    }
}

// More pages: Standings, Box Office and the rest, from the page's own list
private struct MorePages: View {
    let spec: SideSpec
    let pick: (String) -> Void

    var body: some View {
        NavigationStack {
            List(spec.more) { i in
                Button { pick(i.id) } label: {
                    HStack {
                        Label { Text(i.title) } icon: { SideIcon.image(i.icon) }
                        Spacer()
                        if spec.cur == i.id { Image(systemName: "checkmark").foregroundStyle(.tint) }
                    }
                    .contentShape(Rectangle())
                }
                .foregroundStyle(.primary)
            }
            .navigationTitle("More pages")
            .navigationBarTitleDisplayMode(.inline)
        }
        .presentationDetents([.medium, .large])
    }
}

private struct DayPicker: View {
    @State var date: Date
    let done: (Date?) -> Void

    var body: some View {
        NavigationStack {
            DatePicker("Day", selection: $date, displayedComponents: .date)
                .datePickerStyle(.graphical)
                .padding(.horizontal)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel", systemImage: "xmark") { done(nil) } }
                    ToolbarItem(placement: .confirmationAction) { Button("Show this day", systemImage: "checkmark") { done(date) } }
                }
        }
        .presentationDetents([.large])
    }
}

// An icon the page named: an Apple symbol, or Slate's own hammer. A name this iOS doesn't know becomes a plain dot.
@MainActor
enum SideIcon {
    static func image(_ name: String) -> Image {
        if name == "slate.axe" { return axe }
        return Image(systemName: UIImage(systemName: name) == nil ? "circle.fill" : name)
    }
    private static let axe: Image = {
        let r = ImageRenderer(content: SlateAxeIcon(filled: true).frame(width: 26, height: 26))
        r.scale = 3
        guard let i = r.uiImage else { return Image(systemName: "hammer.fill") }
        return Image(uiImage: i.withRenderingMode(.alwaysTemplate))
    }()
}

// Every tab shows the same one web page: the tab you're on holds it, so changing tabs never reloads anything.
private struct SideWebSlot: UIViewRepresentable {
    @ObservedObject var model: WebModel
    let active: Bool

    func makeUIView(context: Context) -> WebHolder { WebHolder() }
    func updateUIView(_ holder: WebHolder, context: Context) { if active { holder.hold(SlateWebView.shared(model)) } }
}

// Holds the shared web page and keeps it the holder's size. Taking the page from another holder moves it as it is.
final class WebHolder: UIView {
    private weak var web: WKWebView?
    func hold(_ w: WKWebView) {
        guard w.superview !== self else { return }
        web = w
        w.frame = bounds
        w.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addSubview(w)
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        guard let web, web.superview === self, web.frame != bounds else { return }
        web.frame = bounds
    }
}
