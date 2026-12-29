// "Tasks" on the phone: ticked where they stand (home screen and lock screen), "+" for a new one, and a lock that lays the list
// on the lock screen as a large card. The store and what the buttons do: Ortak/Isler.swift.
import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

struct IslerEntry: TimelineEntry { let e: Entry, l: [Gorev], kilitte: Bool, ray: Bool; var date: Date { e.date } }
struct IslerProvider: AppIntentTimelineProvider {
    let p = Provider<IslerSecimi>(off: 3, ses: 1)
    func paket(_ e: Entry, _ h: [Gorev], _ k: Bool, _ ray: Bool = true) -> IslerEntry { IslerEntry(e: e, l: h.filter { IsDepo.dursun($0, e.date) }, kilitte: k, ray: ray) }
    static let ornek = [Gorev(id: "1", t: turkish ? "Annemi ara" : "Call mum", c: ["#2b62ff", "#9b63ff"]), Gorev(id: "2", t: turkish ? "Fırçaları yıka" : "Wash the brushes", c: ["#ff6a58", "#d8102c"]), Gorev(id: "3", t: turkish ? "Mektubu gönder" : "Send the letter", c: ["#12b780", "#b6ee3e"])]
    func placeholder(in c: Context) -> IslerEntry { paket(p.placeholder(in: c), IslerProvider.ornek, false) }
    func snapshot(for i: IslerSecimi, in c: Context) async -> IslerEntry { let e = await p.snapshot(for: i, in: c); return c.isPreview && e.snap == nil ? placeholder(in: c) : paket(e, IsDepo.hepsi(), Kilit.istendi != nil, i.bakis == .ray) }
    func timeline(for i: IslerSecimi, in c: Context) async -> Timeline<IslerEntry> {
        if !IsDepo.taze { await IsDepo.esle() } // just touched: the answer first
        let h = IsDepo.hepsi(), k = Kilit.istendi.map { Date.now.timeIntervalSince($0) < 8 * 3600 } ?? false, son = IsDepo.ayrilis(h), s = p.snap()
        let kilit = c.family == .accessoryRectangular || c.family == .accessoryCircular
        let ray = i.bakis == .ray, t = kilit ? nil : await p.timeline(for: i, in: c)
        var l = t?.entries ?? [p.entry(.now, s, i)]
        // the large rails weigh about 0.16 MB in every moment and iOS takes about 8 MB in all: every palette for 20 minutes, then every third one until the next timeline (28 Dec 2026: 60 moments were 13 MB, the widget stayed white)
        if ray, c.family == .systemLarge { l = l.enumerated().filter { $0.offset < 24 || ($0.offset < 48 ? $0.offset % 3 == 0 : $0.offset % 6 == 5) }.map(\.element) }
        // just touched: only the next minutes are drawn, so the answer is there quickly; the long row of moments follows with the next timeline
        let taze = IsDepo.taze || (son.map { $0 > .now } ?? false)
        if taze { l = Array(l.prefix(4)); if !kilit { l += (ray ? [2.6, 5] : [1, 3]).map { p.entry(.now + $0, s, i) }; l.sort { $0.date < $1.date } } } // iOS sometimes shows a new list only at its next moment: two are close by. On the rails not before the marble has arrived (2 s): a new moment cuts its way
        if let son, son > .now { l.append(p.entry(son, s, i)); l.sort { $0.date < $1.date } } // the crossed out ones leave
        if !IsDepo.hazir, Anahtar.al() != nil { return Timeline(entries: l.prefix(1).map { paket($0, h, k, ray) }, policy: .after(.now + 60)) } // nothing to read just now: again in a minute, not in forty
        return Timeline(entries: l.map { paket($0, h, k, ray) }, policy: taze && !kilit ? .atEnd : t?.policy ?? .after(.now + 3600))
    }
}

/// ticks: iOS shows the new state in the same moment, before our code has run
struct Tik<V: View>: ToggleStyle {
    let yuz: (Bool) -> V
    func makeBody(configuration c: Configuration) -> some View { yuz(c.isOn).contentShape(Rectangle()) }
}
struct IsSatir<V: View>: View {
    let g: Gorev, kart: Bool; @ViewBuilder let yuz: (Bool) -> V
    var body: some View {
        Group { if kart { Toggle(isOn: g.b != nil, intent: KilitIsaretIntent(g.id)) { Text(g.t) } } else { Toggle(isOn: g.b != nil, intent: IsaretIntent(g.id)) { Text(g.t) } } }.toggleStyle(Tik(yuz: yuz)).accessibilityLabel(g.t)
    }
}
/// the drop one ticks, the same as in the Mac tool: clear while the task waits, full of its colour with a check when it is done
struct Damla: Shape {
    /// a round foot that runs up into a point (glsl.ts, `tear`)
    func path(in r: CGRect) -> Path {
        let u = r.height / 29.5, R = 11.6 * u, c = CGPoint(x: r.midX, y: r.maxY - R), a = asin((11.6 - 0.9) / 17.0), t = CGPoint(x: r.midX, y: r.minY)
        return Path { p in p.move(to: t); p.addQuadCurve(to: CGPoint(x: c.x + R * cos(a * 0.35), y: c.y - R * sin(a * 0.35)), control: CGPoint(x: c.x + R * 0.55, y: c.y - R * 0.95)); p.addArc(center: c, radius: R, startAngle: .radians(-a * 0.35), endAngle: .radians(.pi + a * 0.35), clockwise: false); p.addQuadCurve(to: t, control: CGPoint(x: c.x - R * 0.55, y: c.y - R * 0.95)); p.closeSubpath() }
    }
}
struct TikDamla: View {
    let c: [String], on: Bool, boy: CGFloat
    @Environment(\.widgetRenderingMode) var mod
    var body: some View {
        let w = boy * 0.80, r = LinearGradient(colors: c.map(Color.init(hex:)), startPoint: .topLeading, endPoint: .bottomTrailing)
        ZStack {
            if mod != .fullColor { if on { Damla().fill(.white) } else { Damla().stroke(.white, lineWidth: 1.6) } }
            else {
                if on { Damla().fill(r) } else { Damla().fill(LinearGradient(colors: [Color(red: 1, green: 0.985, blue: 0.96), Color(red: 0.80, green: 0.76, blue: 0.76), Color(red: 0.97, green: 0.93, blue: 0.90)], startPoint: .topLeading, endPoint: .bottomTrailing)) }
                Damla().stroke(LinearGradient(colors: [.white.opacity(0.9), .black.opacity(0.30), .white.opacity(0.8)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 0.8)
                Ellipse().fill(.white.opacity(0.9)).frame(width: w * 0.17, height: boy * 0.24).rotationEffect(.degrees(16)).offset(x: -w * 0.20, y: boy * 0.10)
            }
            if on { Image(systemName: "checkmark").font(.system(size: boy * 0.38, weight: .black)).foregroundStyle(mod == .fullColor ? .white : .black).shadow(color: .black.opacity(mod == .fullColor ? 0.7 : 0), radius: 1).offset(y: boy * 0.10) }
        }.frame(width: w, height: boy).shadow(color: .black.opacity(mod == .fullColor ? 0.35 : 0), radius: 1.5, y: 1)
    }
}
/// what stands in a row after "delete" or "tomorrow": touch it and the task is back
struct GeriSoz: View {
    let g: Gorev, tr: Bool, boy: CGFloat
    var body: some View {
        HStack(spacing: 9) {
            Image(systemName: "arrow.uturn.backward").font(.system(size: boy, weight: .heavy)).frame(width: boy + 6)
            (Text(g.n == "sil" ? (tr ? "Silindi, geri al" : "Deleted, undo") : (tr ? "Yarına, geri al" : "Tomorrow, undo")) + Text("  " + g.t).foregroundStyle(.white.opacity(0.8))).font(.gov(boy)).lineLimit(1); Spacer(minLength: 0)
        }.opacity(0.9)
    }
}
/// tomorrow and delete, at the end of a row
struct SonDugmeler: View {
    let g: Gorev, kart: Bool, tr: Bool
    func d(_ tur: String, _ resim: String, _ ad: String) -> some View {
        // a switch, not a button: iOS shows its new face in the same moment, before the list is drawn again
        let yuz = Tik { on in Image(systemName: on ? "checkmark" : resim).font(.system(size: 15, weight: on ? .black : .bold)).opacity(on ? 1 : 0.92).frame(width: 34).frame(maxHeight: .infinity) }
        return Group { if kart { Toggle(isOn: false, intent: KilitKaldirIntent(g.id, tur)) { Text(ad) } } else { Toggle(isOn: false, intent: KaldirIntent(g.id, tur)) { Text(ad) } } }.toggleStyle(yuz).accessibilityLabel(ad + ": " + g.t)
    }
    var body: some View { HStack(spacing: 0) { d("yarin", "arrow.right", tr ? "Yarına at" : "Move to tomorrow"); d("sil", "trash", tr ? "Sil" : "Delete") } }
}
/// up and down through the list
struct Oklar: View {
    let bas: Int, boy: Int, n: Int, kart: Bool, tr: Bool
    func ok(_ k: Int, _ resim: String, _ ad: String, _ acik: Bool) -> some View {
        let yuz = Image(systemName: resim).font(.system(size: 15, weight: .heavy)).opacity(acik ? 1 : 0.3).frame(width: 30, height: 34).contentShape(Rectangle())
        return Group { if !acik { yuz.accessibilityHidden(true) } else if kart { Button(intent: KilitSayfaIntent(k)) { yuz } } else { Button(intent: SayfaIntent(k)) { yuz } } }.buttonStyle(.plain).accessibilityLabel(ad)
    }
    var body: some View { if n > boy { HStack(spacing: 0) { ok(max(0, bas - boy), "chevron.up", tr ? "Öncekiler" : "Previous tasks", bas > 0); ok(min(n - boy, bas + boy), "chevron.down", tr ? "Sonrakiler" : "Next tasks", bas + boy < n) } } }
}
func bosSoz(_ tr: Bool) -> String { !IsDepo.hazir ? (Anahtar.al() == nil ? (tr ? "Deftere giriş yapınca görevlerin burada" : "Sign in to the journal and your tasks are here") : (tr ? "Görevlerin geliyor…" : "Your tasks are coming…")) : (tr ? "Hepsi bitti. Gün senin." : "All done. The day is yours.") }

struct IslerFace: View {
    let k: IslerEntry
    @Environment(\.widgetFamily) var family
    var e: Entry { k.e }
    var body: some View {
        switch family {
        case .accessoryRectangular: kilit
        case .accessoryCircular: ZStack { AccessoryWidgetBackground(); VStack(spacing: -2) { Image(systemName: "checklist").font(.system(size: 14, weight: .bold)); Text("\(k.l.filter { $0.b == nil }.count)").font(.system(size: 24, weight: .bold, design: .rounded)) } }.widgetURL(yol("/tasks"))
        default: ev
        }
    }
    /// under the clock: three tasks at most, each one a whole line to touch, and "+" for a new one (iOS asks for the face or the code, then the small writing box opens)
    var kilit: some View {
        HStack(spacing: 5) {
            VStack(alignment: .leading, spacing: 0) {
                if k.l.isEmpty { Text(bosSoz(e.tr)).font(.system(size: 15, weight: .bold)).frame(maxHeight: .infinity) }
                ForEach(IsDepo.once(k.l, e.date).prefix(3), id: \.id) { g in
                    IsSatir(g: g, kart: k.kilitte) { on in
                        HStack(spacing: 5) { Image(systemName: g.n == "sil" || g.n == "yarin" ? "arrow.uturn.backward" : on ? "checkmark.circle.fill" : "circle").font(.system(size: 14.5, weight: .bold)).widgetAccentable(); Text(g.t).font(.system(size: 14.5, weight: .bold)).strikethrough(on).opacity(on ? 0.75 : 1).lineLimit(1); Spacer(minLength: 0) }.frame(maxHeight: .infinity)
                    }
                }
            }
            Button(intent: YazIntent()) { Image(systemName: "plus").font(.system(size: 17, weight: .black)).frame(width: 30).frame(maxHeight: .infinity).background(.white.opacity(0.22), in: RoundedRectangle(cornerRadius: 9, style: .continuous)).contentShape(Rectangle()) }.buttonStyle(.plain).accessibilityLabel(e.L("Write a task", "İş yaz")).padding(.trailing, -4)
        }.kilitYuz().widgetURL(yol("/tasks"))
    }
    func dugme(_ ad: String, _ boy: CGFloat, on: Bool = false) -> some View { KromDugme(e: e, ad: ad, boy: boy, on: on) }
    var kalan: Int { k.l.filter { $0.b == nil }.count }
    var ev: some View {
        let small = family == .systemSmall, large = family == .systemLarge, b: CGFloat = large ? 34 : 30, boy = large ? 7 : 3, ilk = small ? 0 : IsDepo.sayfa(k.l.count, boy), satir: CGFloat = large ? 36 : small ? 28 : 29
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                Text(e.L("Tasks", "Görevler")).font(.su(small ? 21 : large ? 28 : 23)).baslik(e).beyazKenar(e).lineLimit(1).minimumScaleFactor(0.7)
                if !small && kalan > 0 { Text("\(kalan)").font(.gov(16)).opacity(0.95).beyazKenar(e) }; Spacer(minLength: 0)
                if !small { Oklar(bas: ilk, boy: boy, n: k.l.count, kart: k.kilitte, tr: e.tr).beyazKenar(e) }
                if !small { Button(intent: KilitIntent()) { dugme(k.kilitte ? "lock.fill" : "lock.open", b, on: k.kilitte) }.buttonStyle(.plain).accessibilityLabel(k.kilitte ? e.L("Take off the Lock Screen", "Kilit ekranından kaldır") : e.L("Show on the Lock Screen", "Kilit ekranında göster")) }
                Button(intent: YazIntent()) { dugme("plus", small ? 26 : b) }.buttonStyle(.plain).accessibilityLabel(e.L("Write a task", "İş yaz"))
            }.padding(.leading, small ? 2 : 6).frame(height: large ? 38 : small ? 27 : 30)
            Spacer(minLength: 0)
            if k.l.isEmpty { Text(bosSoz(e.tr)).font(.gov(small ? 15 : 17)).beyazKenar(e).padding(.leading, small ? 2 : 6); Spacer(minLength: 0) }
            VStack(spacing: large ? 5 : 3) { ForEach(Array((small ? IsDepo.once(k.l, e.date) : k.l).dropFirst(ilk).prefix(boy).enumerated()), id: \.element.id) { _, g in
                let gitti = g.n == "sil" || g.n == "yarin"
                HStack(spacing: 0) {
                    IsSatir(g: g, kart: k.kilitte) { on in
                        if gitti && on { GeriSoz(g: g, tr: e.tr, boy: small ? 13 : 15).beyazKenar(e).frame(maxHeight: .infinity) } else {
                            HStack(spacing: small ? 7 : 11) {
                                TikDamla(c: g.c, on: on, boy: large ? 23 : small ? 17 : 19)
                                Text(g.t).font(.gov(small ? 14 : large ? 17 : 16)).strikethrough(on).opacity(on ? 0.8 : 1).lineLimit(1).beyazKenar(e); Spacer(minLength: 2)
                            }.frame(maxHeight: .infinity)
                        }
                    }
                    if !small && g.b == nil { SonDugmeler(g: g, kart: k.kilitte, tr: e.tr).beyazKenar(e) }
                }.padding(.leading, small ? 9 : 13).padding(.trailing, small ? 6 : 8).frame(height: satir).background { Cubuk(e: e) }
            } }
            if large { Spacer(minLength: 0) }
        }.koyu(e).widgetURL(yol("/tasks"))
    }
}
struct IslerWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "isler", intent: IslerSecimi.self, provider: IslerProvider()) { k in IslerIci(k: k) }
            .configurationDisplayName(turkish ? "Görevler" : "Tasks").description(turkish ? "Yerinde işaretle, + ile yaz, kilit ekranına koy" : "Tick them here, + writes one, lay them on the Lock Screen")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular]).contentMarginsDisabled()
    }
}

/// the large card on the lock screen
struct KilitKart: View {
    let s: KilitNitelik.ContentState, eski: Bool; var ada = false
    var l: [Gorev] { eski ? s.isler.filter { $0.b == nil || $0.n == "bitti" } : s.isler }
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !ada { HStack(spacing: 10) {
                Text(s.tr ? "Görevler" : "Tasks").font(.su(21)).lineLimit(1); Spacer(minLength: 0)
                if s.kalan > 3 { Text("\(s.kalan)").font(.gov(15)).opacity(0.9) }
                Oklar(bas: s.bas, boy: 3, n: s.hepsi, kart: true, tr: s.tr)
                Link(destination: yol("/is-yaz")) { HStack(spacing: 5) { Image(systemName: "plus").font(.system(size: 14, weight: .black)); Text(s.tr ? "Yaz" : "Write").font(.gov(15)) }.foregroundStyle(Color(red: 0.09, green: 0.06, blue: 0.16)).padding(.horizontal, 13).frame(height: 32).background(LinearGradient(colors: [.white, Color(red: 0.82, green: 0.82, blue: 0.88)], startPoint: .top, endPoint: .bottom), in: Capsule()) }.accessibilityLabel(s.tr ? "İş yaz" : "Write a task")
                Button(intent: KilitIntent()) { Image(systemName: "xmark").font(.system(size: 13, weight: .heavy)).frame(width: 32, height: 32).background(.white.opacity(0.18), in: Circle()) }.buttonStyle(.plain).accessibilityLabel(s.tr ? "Kilit ekranından kaldır" : "Take off the Lock Screen")
            }.padding(.bottom, 3) }
            if l.isEmpty { Text(s.tr ? "Hepsi bitti. Gün senin." : "All done. The day is yours.").font(.gov(17)).padding(.vertical, 14) }
            ForEach(l.prefix(3), id: \.id) { g in
                HStack(spacing: 0) { IsSatir(g: g, kart: true) { on in
                    if on && (g.n == "sil" || g.n == "yarin") { GeriSoz(g: g, tr: s.tr, boy: 16).frame(height: ada ? 31 : 34) } else { HStack(spacing: 11) { TikDamla(c: g.c, on: on, boy: 24); Text(g.t).font(.gov(17)).strikethrough(on).opacity(on ? 0.55 : 1).lineLimit(1); Spacer(minLength: 4) }.frame(height: ada ? 31 : 34) }
                }; if g.b == nil { SonDugmeler(g: g, kart: true, tr: s.tr).frame(height: ada ? 31 : 34).padding(.trailing, -8) } }
            }
        }.foregroundStyle(.white)
    }
}
struct KilitWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: KilitNitelik.self) { c in
            KilitKart(s: c.state, eski: c.isStale).padding(.horizontal, 17).padding(.vertical, 11).activityBackgroundTint(Color(red: 0.07, green: 0.05, blue: 0.13).opacity(0.93)).activitySystemActionForegroundColor(.white).widgetURL(yol("/tasks"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) { KilitKart(s: c.state, eski: c.isStale, ada: true).padding(.horizontal, 6) }
            } compactLeading: { Image(systemName: "checklist").foregroundStyle(.white) } compactTrailing: { Text("\(c.state.kalan)").font(.system(size: 15, weight: .heavy)) } minimal: { Text("\(c.state.kalan)").font(.system(size: 14, weight: .heavy)) }.widgetURL(yol("/tasks"))
        }
    }
}
