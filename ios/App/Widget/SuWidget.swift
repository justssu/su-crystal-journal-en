// SU'rreal on the phone's home and lock screen: the day as one stroke of paint, what comes next, how much is left.
// The journal app writes the next seven days into the shared group (src/lib/phoneWidget.ts); nothing is fetched from here.
import AppIntents
import ImageIO
import SwiftUI
import WidgetKit

struct Item: Codable { let t: String, a: Int, c: [String]; var id: String? = nil }
struct Day: Codable { let day: String, items: [Item], left: Int, first: String? }
struct Snap: Codable { let lang: String; var days: [Day]; var tasks: [Item]? = nil, marks: [String: [String]]? = nil, q: [String]? = nil }
struct Entry: TimelineEntry { let date: Date, day: Day?, tr: Bool; var art: Int? = nil, name = "", snap: Snap? = nil, ses = 0, oda = false }

/// how a widget looks, her choice for each one (hold it, "Edit Widget"): the block of clear glass, or the lit room
enum Gorunum: String, AppEnum {
    case cam, oda
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Görünüm · Look"
    static let caseDisplayRepresentations: [Gorunum: DisplayRepresentation] = [.cam: "Düz cam · Glass", .oda: "Işıklı oda · Lit room"]
}
protocol Secim: WidgetConfigurationIntent { var gorunum: Gorunum { get } }
struct CamSecimi: Secim { static let title: LocalizedStringResource = "Görünüm · Look"; @Parameter(title: "Görünüm · Look", default: .cam) var gorunum: Gorunum }
/// the castle window stands in the room from the start
struct SatoSecimi: Secim { static let title: LocalizedStringResource = "Görünüm · Look"; @Parameter(title: "Görünüm · Look", default: .oda) var gorunum: Gorunum }

/// the palette clock of the journal (src/su19/palet.ts): 50 seconds each, one after another; the timeline holds a
/// moment for each of them, so the widget changes together with the journal.
func anki(_ d: Date) -> Int { Int((d.timeIntervalSince1970 + 5) / 50) % paletler.count }
extension Entry { /// the three colours of this widget, wide and narrow: each kind of widget speaks with another voice of the palette (prizma.ts: `ses`)
    func yay<T>(_ c: [T]) -> [T] { [c[0], c[0], c[0], c[1], c[1], c[0], c[2], c[0]] }
    var tam: [Color] { yay(paletler[anki(date)].ses[ses % 8]).map(Color.init(hex:)) }; var derin: [Color] { paletler[anki(date)].derin.map(Color.init(hex:)) } }
extension Font { static func su(_ z: CGFloat) -> Font { .custom("Gloock-Regular", fixedSize: z) }; /** the words of the Mac tools */ static func gov(_ z: CGFloat) -> Font { .custom("InstrumentSans-Bold", fixedSize: z) } }
// written by scripts/widget_palet.mjs from src/su19/prizma.ts: every palette in one round, and its deep tones (white words stay readable on them)
let paletler: [(ses: [[String]], derin: [String])] = [
    ([["#3354e6", "#7aa8ff", "#141a66"], ["#ff6a58", "#d8102c", "#e6ecff"], ["#7aa8ff", "#e6ecff", "#3354e6"], ["#e6ecff", "#ff6a58", "#7aa8ff"], ["#3354e6", "#141a66", "#ff6a58"], ["#d8102c", "#ff6a58", "#510e54"], ["#7aa8ff", "#3354e6", "#d8102c"], ["#510e54", "#d8102c", "#141a66"]], ["#18286e", "#263fad", "#384d75", "#7f352c", "#293855"]), // Buzul orkide
    ([["#d81c18", "#ff6a3c", "#540b16"], ["#e070b0", "#5a1c70", "#ffd4d8"], ["#ff6a3c", "#ffd4d8", "#d81c18"], ["#ffd4d8", "#e070b0", "#ff6a3c"], ["#d81c18", "#540b16", "#e070b0"], ["#5a1c70", "#e070b0", "#3f2054"], ["#ff6a3c", "#d81c18", "#5a1c70"], ["#3f2054", "#5a1c70", "#540b16"]], ["#630d0b", "#961311", "#7f351e", "#5a1c70", "#5c2616"]), // Krom örümcek
    ([["#ff3c10", "#ff9a18", "#b01014"], ["#a860ff", "#3a2cc0", "#ffa8e0"], ["#ff9a18", "#ffe8a8", "#ff3c10"], ["#ffe8a8", "#ffa8e0", "#ff9a18"], ["#ff3c10", "#b01014", "#a860ff"], ["#ffa8e0", "#ffe8a8", "#a860ff"], ["#ff9a18", "#ff3c10", "#ffa8e0"], ["#b01014", "#3a2cc0", "#ff3c10"]], ["#5c1606", "#902209", "#5f3690", "#3a2cc0", "#442768"]), // Alev krizantem
    ([["#ff1f8c", "#ff6a4c", "#80147a"], ["#a8ea50", "#ff70c0", "#ffc83c"], ["#ff70c0", "#c078ff", "#a8ea50"], ["#ffc83c", "#a8ea50", "#ff6a4c"], ["#ff1f8c", "#80147a", "#a8ea50"], ["#ff6a4c", "#ff1f8c", "#ffc83c"], ["#ff70c0", "#a8ea50", "#ff6a4c"], ["#c078ff", "#ff70c0", "#80147a"]], ["#600c35", "#90124f", "#753458", "#7f3526", "#582742"]), // Şeker kalp
    ([["#e85400", "#ff8a10", "#541905"], ["#5c2c88", "#461c54", "#e4ded0"], ["#ff8a10", "#ffc860", "#e85400"], ["#e4ded0", "#5c2c88", "#ffc860"], ["#e85400", "#541905", "#5c2c88"], ["#ffc860", "#ff8a10", "#e4ded0"], ["#ff8a10", "#e85400", "#ffc860"], ["#541905", "#461c54", "#e85400"]], ["#541e00", "#832f00", "#754007", "#5c2c88", "#552e05"]), // Kabuk
    ([["#0c68ff", "#08c8b0", "#0a1e9c"], ["#ff1c94", "#0a1e9c", "#ffb010"], ["#28e048", "#c8f020", "#08c8b0"], ["#c8f020", "#ffb010", "#28e048"], ["#0c68ff", "#0a1e9c", "#ff1c94"], ["#ffb010", "#c8f020", "#ff1c94"], ["#28e048", "#08c8b0", "#ffb010"], ["#08c8b0", "#0c68ff", "#28e048"]], ["#052c6c", "#0845aa", "#10581c", "#901054", "#0b3f14"]), // Gece balesi
    ([["#ff0cb8", "#ffb8ee", "#5a0850"], ["#0d1554", "#a0f020", "#0c60e0"], ["#18e0b8", "#0c60e0", "#ffb8ee"], ["#ffb8ee", "#18e0b8", "#ff0cb8"], ["#ff0cb8", "#5a0850", "#0d1554"], ["#a0f020", "#0d1554", "#5a0850"], ["#18e0b8", "#ffb8ee", "#a0f020"], ["#0c60e0", "#18e0b8", "#0d1554"]], ["#5c0442", "#900768", "#095848", "#900768", "#073f34"]), // Neon damla
    ([["#6a1cf4", "#e02c60", "#28087a"], ["#a0f030", "#28d8c0", "#ffc410"], ["#ff6a10", "#ffc410", "#e02c60"], ["#ffc410", "#a0f030", "#ff6a10"], ["#6a1cf4", "#28087a", "#a0f030"], ["#e02c60", "#6a1cf4", "#ff6a10"], ["#ff6a10", "#e02c60", "#e02c60"], ["#28d8c0", "#a0f030", "#28087a"]], ["#390f84", "#5a18cf", "#8f1c3d", "#28087a", "#6b152e"]), // Menekşe
    ([["#dc1410", "#ff5a0c", "#580614"], ["#e8207c", "#48085c", "#f8f040"], ["#ff5a0c", "#ffb018", "#dc1410"], ["#f8f040", "#e8207c", "#ffb018"], ["#dc1410", "#580614", "#e8207c"], ["#ffb018", "#ff5a0c", "#f8f040"], ["#ff5a0c", "#dc1410", "#ffb018"], ["#48085c", "#e8207c", "#580614"]], ["#650907", "#980e0b", "#852f06", "#94144f", "#642305"]), // Kiraz
    ([["#f86c04", "#ffb838", "#7a2404"], ["#8c84ff", "#3018b8", "#f4f4f0"], ["#ffb838", "#f4f4f0", "#f86c04"], ["#f4f4f0", "#8c84ff", "#ffb838"], ["#f86c04", "#7a2404", "#8c84ff"], ["#3018b8", "#8c84ff", "#194c54"], ["#ffb838", "#f86c04", "#3018b8"], ["#7a2404", "#194c54", "#f86c04"]], ["#4f2201", "#7c3602", "#3018b8", "#7c3602", "#2a15a3"]), // Kaplan
    ([["#ff1488", "#ff7010", "#d4b8ff"], ["#f4e418", "#e01090", "#ff7010"], ["#9444e0", "#d4b8ff", "#380c60"], ["#d4b8ff", "#ff1488", "#9444e0"], ["#ff1488", "#d4b8ff", "#f4e418"], ["#ff7010", "#ff1488", "#f4e418"], ["#9444e0", "#380c60", "#ff7010"], ["#e01090", "#f4e418", "#380c60"]], ["#600833", "#960c50", "#662f9b", "#380c60", "#4a2270"]), // Mor kalp
    ([["#08b848", "#48f088", "#045425"], ["#ffa808", "#ffe890", "#0a1c70"], ["#0a78e8", "#0a1c70", "#48f088"], ["#48f088", "#0a78e8", "#08b848"], ["#08b848", "#045425", "#ffa808"], ["#ffe890", "#ffa808", "#045425"], ["#0a78e8", "#48f088", "#ffe890"], ["#045425", "#ffe890", "#08b848"]], ["#023816", "#045823", "#064d94", "#0a1c70", "#05376b"]), // Zümrüt nilüfer
    ([["#3c58ff", "#1cc8f8", "#181c98"], ["#e8103c", "#181c98", "#ff7a10"], ["#ff7a10", "#e8103c", "#f0f020"], ["#1cc8f8", "#30f070", "#3c58ff"], ["#3c58ff", "#181c98", "#e8103c"], ["#f0f020", "#30f070", "#ff7a10"], ["#ff7a10", "#f0f020", "#f0f020"], ["#30f070", "#1cc8f8", "#f0f020"]], ["#1b2771", "#2a3db1", "#9a0b28", "#181c98", "#74081e"]), // Gökkuşağı gelincik
    ([["#f8281c", "#ff7c1c", "#681024"], ["#38d0d8", "#2c5cf0", "#f4e448"], ["#ff7c1c", "#f4e448", "#f8281c"], ["#f4e448", "#38d0d8", "#ff7c1c"], ["#f8281c", "#681024", "#38d0d8"], ["#2c5cf0", "#38d0d8", "#40107c"], ["#ff7c1c", "#f8281c", "#2c5cf0"], ["#681024", "#40107c", "#f8281c"]], ["#61100b", "#981911", "#175558", "#2042ad", "#103d3f"]), // Lav mozaik
    ([["#30c820", "#e8f010", "#0b5412"], ["#a868ff", "#f0e4ff", "#e838c8"], ["#e838c8", "#a868ff", "#ff8c10"], ["#f0e4ff", "#0b5412", "#a868ff"], ["#30c820", "#0b5412", "#a868ff"], ["#e8f010", "#30c820", "#ff8c10"], ["#e838c8", "#ff8c10", "#e8f010"], ["#ff8c10", "#e8f010", "#e838c8"]], ["#0e3809", "#15580e", "#832071", "#5b388a", "#621855"]), // Orkide bahçesi
    ([["#dc1098", "#ff5010", "#4c0c78"], ["#94d418", "#681090", "#f4f020"], ["#f4f020", "#94d418", "#ffa810"], ["#ffa810", "#f4f020", "#ff5010"], ["#dc1098", "#4c0c78", "#94d418"], ["#ff5010", "#dc1098", "#ffa810"], ["#f4f020", "#ffa810", "#ff5010"], ["#681090", "#94d418", "#4c0c78"]], ["#5d0740", "#920b65", "#8a2b09", "#4c0c78", "#641f06"]), // Limon alev
    ([["#ff2414", "#ff8a24", "#8c0c14"], ["#2cc83c", "#0c44e0", "#ffe060"], ["#0c44e0", "#0c1354", "#2cc83c"], ["#ffe060", "#2cc83c", "#ff8a24"], ["#ff2414", "#8c0c14", "#2cc83c"], ["#ff8a24", "#ff2414", "#ffe060"], ["#0c44e0", "#2cc83c", "#ff8a24"], ["#8c0c14", "#0c1354", "#ff2414"]], ["#600e08", "#96150c", "#0b3cc6", "#13581b", "#082b8f"]), // Tüy
    ([["#ffa458", "#ff68ac", "#e85c28"], ["#5cb4e8", "#312a54", "#a868e8"], ["#a868e8", "#5cb4e8", "#ff68ac"], ["#ff68ac", "#a868e8", "#ffa458"], ["#ffa458", "#e85c28", "#5cb4e8"], ["#e85c28", "#54253a", "#ffa458"], ["#a868e8", "#ff68ac", "#e85c28"], ["#312a54", "#5cb4e8", "#54253a"]], ["#3d2554", "#5f3b83", "#295067", "#833417", "#1d394a"]), // Opal hücre
]
let sample = Day(day: "", items: [Item(t: "Resim", a: 600, c: ["#2b62ff", "#9b63ff"]), Item(t: "Yürüyüş", a: 1020, c: ["#12b780", "#b6ee3e"])], left: 3, first: nil)
extension Color { init(hex: String) { let v = UInt64(hex.dropFirst(), radix: 16) ?? 0; self.init(red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255) } }
let ink = Color(hex: "#2b2438")

struct Provider<S: Secim>: AppIntentTimelineProvider {
    var off = 0, ses = 0
    func snap() -> Snap? { IsDepo.veri().flatMap { try? JSONDecoder().decode(Snap.self, from: $0) }.map(guncel) }
    /// ticked or written in a widget since the journal was last open: the numbers of the day follow (Ortak/Isler.swift)
    func guncel(_ s: Snap) -> Snap {
        let h = IsDepo.hepsi(), eski = Set((s.tasks ?? []).compactMap(\.id)), bitti = h.filter { $0.b != nil && eski.contains($0.id) }, yeni = h.filter { $0.b == nil && !eski.contains($0.id) }; if bitti.isEmpty && yeni.isEmpty { return s }
        var s = s; s.days = s.days.map { g in Day(day: g.day, items: g.items.filter { i in !bitti.contains { $0.t == i.t } }, left: max(0, g.left - bitti.count + yeni.count), first: g.first.flatMap { f in bitti.contains { $0.t == f } ? nil : f } ?? h.first { $0.b == nil }?.t) }; return s
    }
    func entry(_ d: Date, _ s: Snap?, _ c: S) -> Entry {
        let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "Europe/Istanbul"); f.dateFormat = "yyyy-MM-dd"
        let names = UserDefaults(suiteName: "group.app.surreal.journal")?.stringArray(forKey: "eser") ?? [], k = names.isEmpty ? nil : (Int(d.timeIntervalSince1970 / 1800) + off) % names.count
        return Entry(date: d, day: s?.days.first { $0.day == f.string(from: d) }, tr: s.map { $0.lang == "tr" } ?? (Locale.preferredLanguages.first?.hasPrefix("tr") ?? false), art: k, name: k.map { names[$0] } ?? "", snap: s, ses: ses, oda: c.gorunum == .oda)
    }
    func placeholder(in c: Context) -> Entry { Entry(date: .now, day: sample, tr: true) }
    func snapshot(for i: S, in c: Context) async -> Entry { let e = entry(.now, snap(), i); return c.isPreview && e.day == nil ? placeholder(in: c) : e }
    func timeline(for c: S, in _: Context) async -> Timeline<Entry> {
        if !IsDepo.taze { await IsDepo.esle() }
        let s = snap(), now = Date.now; let bas = ((now.timeIntervalSince1970 + 5) / 50).rounded(.down) * 50 - 4.4
        // iOS gives a widget 40 to 70 new timelines a day. One of 27 minutes, begun again at its end, used them up; then the last moment stood
        // there and its lights and colours with it (owner, 24 Dec). So: 40 minutes in step with the journal, then a new palette every
        // 200 s for half an hour more, then one every twenty minutes for hours. A new timeline is asked for after 40 minutes: 36 a day, which iOS can always give (28 minutes made 51, too many: colours stood still in the evening).
        var anlar: [Double] = (0..<48).map { Double($0) }
        for i in 1...8 { anlar.append(Double(47 + i * 4)) }
        for i in 1...4 { anlar.append(Double(79 + i * 25)) }
        return Timeline(entries: anlar.map { entry($0 == 0 ? now : Date(timeIntervalSince1970: bas + $0 * 50), s, c) }, policy: .after(now + 2400))
    }
}

/// one of her own artworks; every half hour the next one comes in, growing out of the light
struct Art: View {
    let e: Entry
    @Environment(\.displayScale) var olcek
    /// cut to its place and no larger than it is shown: iOS refuses a widget that holds too large a picture and leaves it black (her castle window, 27 Dec 2026)
    static func resim(_ k: Int, _ z: CGSize, _ olcek: CGFloat) -> UIImage? {
        guard z.width > 2, z.height > 2, let u = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.app.surreal.journal")?.appendingPathComponent("eser/\(k).jpg") else { return nil }
        let an = ((try? FileManager.default.attributesOfItem(atPath: u.path)[.modificationDate]) as? Date)?.timeIntervalSince1970 ?? 0
        let o = min(olcek, 3, (420_000 / (z.width * z.height)).squareRoot()), w = (z.width * o).rounded(), h = (z.height * o).rounded()
        return Depo.al("eser\(k):\(an):\(w)x\(h)", disk: true) {
            guard let s = CGImageSourceCreateWithURL(u as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary), let q = CGImageSourceCopyPropertiesAtIndex(s, 0, nil) as? [CFString: Any], let pw = q[kCGImagePropertyPixelWidth] as? CGFloat, let ph = q[kCGImagePropertyPixelHeight] as? CGFloat,
                  let i = CGImageSourceCreateThumbnailAtIndex(s, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceShouldCacheImmediately: false, kCGImageSourceThumbnailMaxPixelSize: max(pw, ph) * min(1, max(w / pw, h / ph))] as CFDictionary) else { return nil } // unpacked no larger than needed: a widget has about 30 MB
            let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true; f.preferredRange = .standard; let b = max(w / CGFloat(i.width), h / CGFloat(i.height)), g = CGSize(width: CGFloat(i.width) * b, height: CGFloat(i.height) * b)
            return UIGraphicsImageRenderer(size: CGSize(width: w, height: h), format: f).image { c in c.cgContext.interpolationQuality = .high; UIImage(cgImage: i).draw(in: CGRect(x: (w - g.width) / 2, y: (h - g.height) / 2, width: g.width, height: g.height)) }
        }
    }
    var body: some View {
        GeometryReader { z in
            if let k = e.art, let i = Art.resim(k, z.size, olcek) { Image(uiImage: i).resizable().tamRenk().frame(width: z.size.width, height: z.size.height).id(e.art).transition(.asymmetric(insertion: .scale(scale: 1.25).combined(with: .opacity), removal: .opacity)) }
            else { LinearGradient(colors: e.tam, startPoint: .topLeading, endPoint: .bottomTrailing) }
        }.animation(.easeInOut(duration: 1.6), value: e.art)
    }
}
/// her wallpaper, sent by the journal (phoneWidget.tsx); before that the one the journal starts with
enum Duvar {
    static var hazir: (Date, Resim)?
    static var surum: String { "\(dosya.1.timeIntervalSince1970)" }
    static var dosya: (URL?, Date) { let u = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.app.surreal.journal")?.appendingPathComponent("duvar.jpg"); return (u, u.flatMap { try? FileManager.default.attributesOfItem(atPath: $0.path)[.modificationDate] as? Date } ?? .distantPast) }
    static var kucuk: UIImage? { Depo.al("duvar" + surum) { dosya.0.flatMap { UIImage(contentsOfFile: $0.path) } ?? UIImage(named: "duvar.jpg") } }
    /// plain black behind the glass: the words turn white
    static var siyahti: (Date, Bool)?
    static var siyah: Bool { let g = dosya.1; if let s = siyahti, s.0 == g { return s.1 }; let v = karaMi; siyahti = (g, v); return v }
    /// the unpacked wallpaper is let go as soon as the glass is worked out
    static func birak() { hazir = nil }
    private static var karaMi: Bool { guard let r = al() else { return false }; let t = r.kaba.reduce(V3.zero, +) / Float(r.kaba.count); return (t.x + t.y + t.z) / 3 < 0.09 }
    static func al() -> Resim? {
        let (u, d) = dosya
        if let h = hazir, h.0 == d { return h.1 }
        guard let im = (u.flatMap { CGImageSourceCreateWithURL($0 as CFURL, nil) }.flatMap { CGImageSourceCreateImageAtIndex($0, 0, [kCGImageSourceShouldCache: false] as CFDictionary) } ?? tekSefer("duvar.jpg")), let r = Resim(im, en: 1100) else { return nil }
        hazir = (d, r); return r
    }
}
extension Entry {
    var isik: [V3] { yay(paletler[anki(date)].ses[ses % 8]).map { let v = UInt64($0.dropFirst(), radix: 16) ?? 0; return V3(Float(v >> 16 & 255), Float(v >> 8 & 255), Float(v & 255)) / 255 } }
    /// the core of the glass is dark on every wallpaper: the words are light
    var gece: Bool { true }
    var tohum: Float { Float(anki(date)) * 0.137 }
    var murekkep: Color { Color(red: 0.98, green: 0.97, blue: 1) }
}
/// the whole widget: a thick clear pane over her wallpaper, held in polished chrome
struct Kose: InsettableShape { var r: CGFloat, i: CGFloat = 0; func path(in q: CGRect) -> Path { Path(roundedRect: q.insetBy(dx: i, dy: i), cornerRadius: max(2, r - i), style: .circular) }; func inset(by a: CGFloat) -> Kose { Kose(r: r, i: i + a) } }
/// The glass of the plate (Cam.swift: `camCiz`): the glass itself without colour, and the palette shining through a mask of its light. One pair of pictures serves every palette.
struct Cam: View {
    /// where the glass stands in the widget; the rest is the ground its light falls on
    static let on = EdgeInsets(top: CGFloat(CamYer.ust), leading: CGFloat(CamYer.sol), bottom: CGFloat(CamYer.alt), trailing: CGFloat(CamYer.sag))
    static let kose: CGFloat = 27
    let e: Entry; var acik = false // open core: the lit room stands behind it
    @Environment(\.displayScale) var olcek
    var body: some View {
        GeometryReader { z in
            let w = z.size.width, h = z.size.height
            ZStack {
                if let (t, l) = Depo.cam(acik ? .cerceve : .pano, w, h, r: Float(Cam.kose), k: Float(min(olcek, 3))) { Image(uiImage: t).resizable(); 
                    if !acik { Sivi(e: e).clipShape(Kose(r: Cam.kose - 10)).padding(10).padding(Cam.on).opacity(0.84).blendMode(.plusLighter) } // the liquid lies on the plate inside the glass
                    ZStack { Sivi(e: e).brightness(0.30).saturation(1.35); Renkli(e: e).opacity(0.25) }.mask(Image(uiImage: l).resizable()).blendMode(.plusLighter) }
                else { LinearGradient(colors: e.derin, startPoint: .topLeading, endPoint: .bottomTrailing) }
                Isiklar(e: e).padding(Cam.on); Kivilcim(e: e, x: 0.95, y: 0.10, an: 1.2).padding(Cam.on)
            }.compositingGroup()
        }.animation(.easeInOut(duration: 2), value: anki(e.date))
    }
}
/// A picture of the bundle that is unpacked only while it is being drawn. A widget may use about 30 MB in all; the ones that are looked at once must not stay unpacked.
/// the same, already made small while it is read; nothing of the large one stays
func kucukSefer(_ ad: String, _ boy: CGFloat) -> CGImage? {
    guard let u = Bundle.main.url(forResource: ad, withExtension: nil), let s = CGImageSourceCreateWithURL(u as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
    return CGImageSourceCreateThumbnailAtIndex(s, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceShouldCacheImmediately: false, kCGImageSourceThumbnailMaxPixelSize: boy] as CFDictionary)
}
func tekSefer(_ ad: String) -> CGImage? {
    guard let u = Bundle.main.url(forResource: ad, withExtension: nil), let s = CGImageSourceCreateWithURL(u as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(s, 0, [kCGImageSourceShouldCache: false] as CFDictionary)
}
/// The liquid of the journal under the glass of a widget (owner, 24 Dec: the widgets get the same ground). A widget can run no painter, so the picture of every
/// palette comes ready made (sivi.png, 6 x 3 tiles: engine.ts, `suSivi`); each kind of widget shows its own piece of it. Small on purpose: it is soft
/// everywhere, and every moment of the timeline carries it.
struct Sivi: View {
    let e: Entry; var orta = false // a bar takes the same piece as the plate below it, only laid across its length
    static var hepsi: CGImage? { tekSefer("sivi.png") }
    static func parca(_ p: Int, _ s: Int, _ oran: CGFloat) -> UIImage? {
        Depo.al("sivi\(p):\(s):\(Int(oran * 20))") {
            guard let c = hepsi else { return nil }; let n = CGFloat(c.width / 6), pay: CGFloat = 0.42 /* a small window on the liquid, as a tool on the desk is one */, en = n * (oran >= 1 ? pay : pay * oran), boy = en / oran
            let yer: [(CGFloat, CGFloat)] = [(0, 0), (1, 0.2), (0.1, 1), (0.9, 0.9), (0.45, 0.4), (0.5, 0), (0, 0.55), (1, 0.6)], (a, b) = yer[s % 8]
            let q = CGRect(x: CGFloat(p % 6) * n + a * (n - en), y: CGFloat(p / 6) * n + b * (n - boy), width: en, height: boy).integral
            guard let k = c.cropping(to: q) else { return nil }; let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true
            return UIGraphicsImageRenderer(size: q.size, format: f).image { _ in UIImage(cgImage: k).draw(in: CGRect(origin: .zero, size: q.size)) }
        }
    }
    /// the new picture lies ready underneath and the old one fades away over it: two half-faded ones let the dark ground through, the colours dipped at every change
    var body: some View { GeometryReader { z in ZStack { if let i = Sivi.parca(anki(e.date), e.ses, orta ? 2.2 : max(0.4, min(3, z.size.width / max(1, z.size.height)))) { Image(uiImage: i).resizable().interpolation(.high).id(e.tur).zIndex(-Double(e.tur % 100_000)).transition(.asymmetric(insertion: .identity, removal: .opacity)) } } }.animation(suzul, value: e.tur) }
}
/// the light of a piece: its own colour and the two next to it, from the lower left to the right
struct Renkli: View { let e: Entry; var n = 0; var body: some View { let p = e.canliRenk, d = [[3, 0, 6], [0, 3, 0], [3, 3, 0], [0, 6, 6]][n % 4]; LinearGradient(colors: d.map { p[$0] }, startPoint: .bottomLeading, endPoint: UnitPoint(x: 1, y: 0.55)) } }
/// the ground she chose
/// In the clear and tinted looks iOS whitens everything opaque: the ground steps aside there, iOS's own glass stands in for it.
/// the dark edge of white words on a stone; the clear and tinted looks turn every shadow white, so there it is left out
struct TasGolge: ViewModifier { @Environment(\.widgetRenderingMode) var mod; func body(content: Content) -> some View { let v = mod == .fullColor; content.shadow(color: .black.opacity(v ? 0.85 : 0), radius: 1).shadow(color: .black.opacity(v ? 0.6 : 0), radius: 4) } }
struct Zeminim: View { let e: Entry; @Environment(\.widgetRenderingMode) var mod; var body: some View { if mod != .fullColor { Color.clear } else if e.oda { Nis(e: e) } else { Cam(e: e) } } }
/// a round piece of the same glass; `dolu` = full of light to the top
struct Kure: View {
    let e: Entry; var dolu = false, boy: CGFloat = 60, n: Float = 0
    @Environment(\.displayScale) var olcek
    @Environment(\.widgetRenderingMode) var mod
    var body: some View { if mod == .fullColor { top } else { Circle().fill(.white.opacity(0.14)).overlay(Circle().inset(by: 1.6).strokeBorder(.white, lineWidth: boy > 40 ? 3 : 1.6)).frame(width: boy, height: boy) } }
    @ViewBuilder var top: some View {
        ZStack {
            if let (t, l) = Depo.cam(.top, boy, boy, r: Float(boy / 2), k: Float(min(olcek, 3)), dolu: dolu ? 1 : 0, n: n) { Image(uiImage: t).resizable(); Renkli(e: e, n: Int(n)).mask(Image(uiImage: l).resizable()).blendMode(.plusLighter) } else { Circle().fill(e.derin[1]) }
        }.compositingGroup().frame(width: boy, height: boy)
    }
}
/// the opening of her castle window, measured on her drawing (width 1, height 1.5)
struct Kemer: Shape { func path(in r: CGRect) -> Path { let w = r.width; return Path { p in p.move(to: CGPoint(x: r.minX + w * 0.12, y: r.minY + w * 1.43)); p.addLine(to: CGPoint(x: r.minX + w * 0.12, y: r.minY + w * 0.526)); p.addCurve(to: CGPoint(x: r.midX, y: r.minY + w * 0.247), control1: CGPoint(x: r.minX + w * 0.12, y: r.minY + w * 0.372), control2: CGPoint(x: r.minX + w * 0.29, y: r.minY + w * 0.247)); p.addCurve(to: CGPoint(x: r.maxX - w * 0.12, y: r.minY + w * 0.526), control1: CGPoint(x: r.maxX - w * 0.29, y: r.minY + w * 0.247), control2: CGPoint(x: r.maxX - w * 0.12, y: r.minY + w * 0.372)); p.addLine(to: CGPoint(x: r.maxX - w * 0.12, y: r.minY + w * 1.43)); p.closeSubpath() } } }
/// her own drawing of a castle window, one of her artworks behind its panes, lit by the palette
struct Pencere: View {
    let e: Entry; var derinlik = 3, canli = true
    @Environment(\.displayScale) var olcek
    var body: some View {
        GeometryReader { q in
            let w = q.size.width
            ZStack {
                Art(e: e).frame(width: w * 0.80, height: w * 1.22).position(x: w / 2, y: w * 0.845).clipShape(Kemer())
                Kemer().fill(LinearGradient(stops: [.init(color: .white.opacity(0.24), location: 0.1), .init(color: .clear, location: 0.36), .init(color: .clear, location: 0.6), .init(color: .white.opacity(0.10), location: 0.74), .init(color: .clear, location: 0.86)], startPoint: .topLeading, endPoint: .bottomTrailing))
                Kemer().stroke(.black.opacity(0.75), lineWidth: w * 0.05).blur(radius: w * 0.025).clipShape(Kemer()) // the frame's shadow falls on the picture
                if let c = Depo.sato(w, min(olcek, 3)) {
                    let r = Image(uiImage: c).resizable().unredacted()
                    r.shadow(color: e.derin[1], radius: 0, x: w * 0.005, y: w * 0.006).shadow(color: e.derin[0], radius: 0, x: w * 0.005 * CGFloat(derinlik) / 3, y: w * 0.006 * CGFloat(derinlik) / 3).shadow(color: .black.opacity(0.5), radius: w * 0.02, x: w * 0.012, y: w * 0.022)
                    // the colours lie IN her chrome: each is cut to the drawing first, then blended with it
                    LinearGradient(colors: e.parlak, startPoint: .topLeading, endPoint: .bottomTrailing).mask(r).opacity(0.5).blendMode(.overlay)
                    LinearGradient(colors: e.parlak, startPoint: .topLeading, endPoint: .bottomTrailing).mask(r).opacity(0.30).blendMode(.color)
                    if canli { // one soft band of light in her chrome; it glides on with every palette
                        LinearGradient(colors: [.clear, .white, .clear], startPoint: .leading, endPoint: .trailing).frame(width: w * 0.55, height: w * 2.4).rotationEffect(.degrees(28)).position(x: w * (0.5 + 0.5 * e.yer(2)), y: w * 0.75).mask(r).opacity(0.44).blendMode(.overlay).animation(suzul, value: e.tur)
                    }
                }
                if canli && derinlik > 3 {
                    ForEach(Array([(0.50, 0.10, 0.4), (0.86, 0.24, 3.7), (0.14, 0.90, 7.0)].enumerated()), id: \.offset) { _, k in Kivilcim(e: e, x: k.0, y: k.1, an: k.2, boy: max(16, w * 0.17)) }
                } else if canli { Kivilcim(e: e, x: 0.5, y: 0.12, an: 2.6, boy: 20); Kivilcim(e: e, x: 0.12, y: 0.88, an: 7.0, boy: 18) }
            }
        }.aspectRatio(2 / 3, contentMode: .fit)
    }
}
struct ArtFace: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    /// the large one carries its name on a bar of glass, as the window on the Mac does
    @ViewBuilder var ad: some View {
        let s = e.name.isEmpty ? (e.tr ? "Defteri bir kez aç" : "Open the journal once") : e.name
        if family == .systemLarge { Text(s).font(.gov(17)).lineLimit(1).foregroundStyle(e.murekkep).beyazKenar(e).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 20).frame(height: 44).background { Cubuk(e: e) } }
        else { Text(s).font(.su(22)).lineLimit(4).minimumScaleFactor(0.7).baslik(e).beyazKenar(e) }
    }
    var body: some View {
        VStack(alignment: .leading) { Spacer(); ad.opacity(family == .systemSmall ? 0 : 1).id(e.name).transition(.push(from: .bottom)) }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading).padding(.trailing, family == .systemMedium ? 150 : 0)
    }
}
/// her artwork of the day as a picture in the pane; her castle window stands only in its own widget (owner, 24 Dec)
struct EserZemin: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    var body: some View {
        ZStack {
            Zeminim(e: e)
            GeometryReader { z in
                let w = z.size.width, h = z.size.height, ic: CGFloat = 20, en = family == .systemMedium ? h - 2 * ic + 16 : w - 2 * ic, boy = family == .systemLarge ? h - 2 * ic - 62 : h - 2 * ic
                Art(e: e).frame(width: en, height: boy).clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 13, style: .continuous).strokeBorder(.white.opacity(0.35), lineWidth: 1))
                    .padding(ic).frame(width: w, height: h, alignment: .topTrailing)
            }.padding(Cam.on)
        }
    }
}

struct Face: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    func L(_ en: String, _ tr: String) -> String { e.tr ? tr : en }
    var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Istanbul")!; return c }
    var minute: Int { let c = cal.dateComponents([.hour, .minute], from: e.date); return c.hour! * 60 + c.minute! }
    var coming: [Item] { (e.day?.items ?? []).filter { $0.a >= minute } }
    func hour(_ a: Int) -> String { String(format: "%02d.%02d", a / 60, a % 60) }
    var number: String { String(cal.component(.day, from: e.date)) }
    var weekday: String { let f = DateFormatter(); f.locale = Locale(identifier: e.tr ? "tr_TR" : "en_US"); f.timeZone = cal.timeZone; f.dateFormat = family == .systemSmall ? "EEEE" : "d MMMM EEEE"; return f.string(from: e.date) }
    var left: String { guard let d = e.day else { return L("Open the journal once", "Defteri bir kez aç") }; return d.left == 0 ? L("Nothing left", "İş kalmadı") : L("\(d.left) left", "\(d.left) iş kaldı") }
    var calm: String { e.day == nil ? L("Open the journal once", "Defteri bir kez aç") : L("The day is yours", "Gün senin") }
   

    var line: String { coming.first.map { "\(hour($0.a))  \($0.t)" } ?? calm }
    func big(_ s: String, _ z: CGFloat) -> some View { Text(s).font(.su(z)).lineLimit(1).minimumScaleFactor(0.6).baslik(e).beyazKenar(e) }
    /// how much is left, on a small stone of glass in its chrome ring; only words when there is nothing to count
    @ViewBuilder var tas: some View {
        if let n = e.day?.left, n > 0 {
            ZStack { Kure(e: e, dolu: true, boy: 70, n: 2); VStack(spacing: -3) { Text("\(n)").font(.su(28)); Text(L("left", "iş")).font(.gov(14)) }.foregroundStyle(.white).modifier(TasGolge()) }.accessibilityElement(children: .ignore).accessibilityLabel(left)
        } else { Text(left).font(.gov(16)).lineLimit(1).beyazKenar(e) }
    }
    var weekdayOnly: String { let f = DateFormatter(); f.locale = Locale(identifier: e.tr ? "tr_TR" : "en_US"); f.timeZone = cal.timeZone; f.dateFormat = "EEEE"; return f.string(from: e.date) }
    var month: String { let f = DateFormatter(); f.locale = Locale(identifier: e.tr ? "tr_TR" : "en_US"); f.timeZone = cal.timeZone; f.dateFormat = "LLLL"; return f.string(from: e.date) }

    var body: some View {
        switch family {
        case .accessoryInline: Text(coming.first.map { "\(hour($0.a)) \($0.t)" } ?? left)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 0) { Text("\(number) \(weekdayOnly)").font(.system(size: 16, weight: .heavy)).widgetAccentable(); Text(line).font(.system(size: 14.5, weight: .bold)); Text(left).font(.system(size: 14.5, weight: .semibold)) }.lineLimit(1).minimumScaleFactor(0.8).kilitYuz()
        case .systemSmall:
            VStack(alignment: .leading, spacing: 0) {
                big(number, 58).padding(.top, -10); Spacer(minLength: 0)
                Text(weekdayOnly).font(.su(24)).baslik(e).beyazKenar(e).lineLimit(1).minimumScaleFactor(0.7)
                Text(line).font(.gov(15)).beyazKenar(e).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 1)
            }.padding(.leading, 5).koyu(e)
        default:
            VStack(alignment: .leading, spacing: 5) {
                if family == .systemLarge {
                    VStack(alignment: .leading, spacing: 2) { big(number, 92).padding(.top, -12); Text(weekdayOnly).font(.su(31)).baslik(e).beyazKenar(e); Text(month).font(.gov(19)).beyazKenar(e) }.lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity, alignment: .leading).overlay(alignment: .topTrailing) { tas }
                } else {
                    HStack(alignment: .center, spacing: 14) {
                        big(number, 68)
                        VStack(alignment: .leading, spacing: 1) { Text(weekdayOnly).font(.su(28)).baslik(e).beyazKenar(e); Text(month).font(.gov(16)).beyazKenar(e) }.lineLimit(1).minimumScaleFactor(0.7); Spacer(minLength: 0); tas
                    }
                }
                Spacer(minLength: 0)
                if family == .systemLarge && !coming.isEmpty {
                    VStack(spacing: 6) { ForEach(Array(coming.prefix(4).enumerated()), id: \.offset) { _, i in
                        HStack(spacing: 9) { Boya(c: i.c, s: 14); HStack(spacing: 9) { Text(hour(i.a)).monospacedDigit(); Text(i.t).lineLimit(1) }.beyazKenar(e); Spacer(minLength: 0) }.font(.gov(16)).padding(.horizontal, 14).frame(height: 38).background { Cubuk(e: e) }
                    } }
                } else { Text(line).font(.gov(17)).beyazKenar(e).lineLimit(family == .systemLarge ? 2 : 1) }
            }.padding(.leading, 5).koyu(e)
        }
    }
}
extension View {
    /// dark, solid letters with a thin white edge and a soft light round them: readable on any picture
func beyazKenar(_ e: Entry) -> some View { modifier(Kenar(e: e)) }
    func koyu(_ e: Entry) -> some View { foregroundStyle(e.murekkep).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading) }
}

let turkish = Locale.preferredLanguages.first?.hasPrefix("tr") ?? false
struct ArtWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "eser", intent: CamSecimi.self, provider: Provider(ses: 7)) { e in
            ArtFace(e: e).zemin(e) {
                EserZemin(e: e)
            }
        }
        .configurationDisplayName(turkish ? "Günün eseri" : "Artwork of the day").description(turkish ? "Koleksiyonlarından bir eser, gün boyu değişir" : "One of your artworks, changing through the day")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled()
    }
}

// ── the other tools of the desk, for the phone ──
func yol(_ p: String) -> URL { URL(string: "surrealjournal://open" + p)! }
extension Entry { func L(_ en: String, _ t: String) -> String { tr ? t : en } }
struct Boya: View { let c: [String]; var s: CGFloat = 16; var body: some View { Circle().fill(LinearGradient(colors: c.map(Color.init(hex:)), startPoint: .topLeading, endPoint: .bottomTrailing)).overlay(alignment: .topLeading) { Ellipse().fill(.white.opacity(0.75)).frame(width: s * 0.34, height: s * 0.2).offset(x: s * 0.2, y: s * 0.16) }.frame(width: s, height: s) } }

struct AyFace: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Istanbul")!; c.firstWeekday = 2; return c }
    /// today: a drop of the palette's deep colour in a chrome ring, so its white number is always read
    func bugun(_ b: CGFloat) -> some View { Circle().fill(LinearGradient(colors: [e.derin[1], e.derin[2]], startPoint: .top, endPoint: .bottom)).overlay(Circle().strokeBorder(LinearGradient(colors: [.white, e.parlak[0], .white], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: b > 30 ? 2.5 : 1.5)).frame(width: b, height: b).shadow(color: .black.opacity(0.35), radius: 1.5, y: 1) }
    var body: some View {
        let c = cal, today = c.component(.day, from: e.date), first = c.date(from: c.dateComponents([.year, .month], from: e.date))!, count = c.range(of: .day, in: .month, for: e.date)!.count, lead = (c.component(.weekday, from: first) + 5) % 7, large = family == .systemLarge, small = family == .systemSmall
        let f = DateFormatter(); let _ = { f.locale = Locale(identifier: e.tr ? "tr_TR" : "en_US"); f.timeZone = c.timeZone; f.dateFormat = "LLLL" }(); let ad = f.string(from: e.date)
        let k = DateFormatter(); let _ = { k.locale = Locale(identifier: "en_US_POSIX"); k.timeZone = c.timeZone; k.dateFormat = "yyyy-MM-" }(); let pre = k.string(from: e.date)
        let rows = (lead + count + 6) / 7
        VStack(alignment: .leading, spacing: large ? 8 : 2) {
            Text(ad).font(.su(large ? 34 : 19)).baslik(e).beyazKenar(e).lineLimit(1)
            VStack(spacing: 0) { ForEach(0..<rows, id: \.self) { r in
                HStack(spacing: 0) { ForEach(0..<7, id: \.self) { x in
                    let d = r * 7 + x - lead + 1, on = d == today, m = e.snap?.marks?[pre + String(format: "%02d", d)] ?? []
                    ZStack { if d >= 1 && d <= count {
                        if on { bugun(large ? 42 : small ? 20 : 22).frame(width: 1, height: 1) }
                        Text("\(d)").font(.gov(large ? 20 : small ? (rows > 5 ? 11 : 11.5) : (rows > 5 ? 12.5 : 14))).monospacedDigit().lineLimit(1).fixedSize().foregroundStyle(on ? .white : e.murekkep).beyazKenar(e)
                        if !m.isEmpty && !(on && !large) { HStack(spacing: 2) { ForEach(m, id: \.self) { Circle().fill(Color(hex: $0)).overlay(Circle().stroke(.white.opacity(0.8), lineWidth: 0.5)).frame(width: large ? 7 : 3.6, height: large ? 7 : 3.6) } }.offset(y: large ? 14 : small ? 8.4 : 7.4) }
                    } }.compositingGroup().frame(maxWidth: .infinity, maxHeight: .infinity)
                } }
            } }
        }.koyu(e).padding(.horizontal, small ? -6 : 0).padding(.bottom, large ? 0 : -3).widgetURL(yol("/calendar/month"))
    }
}
struct SoruFace: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    var body: some View {
        let c = Calendar.current, q = e.snap.flatMap { s in s.days.firstIndex { $0.day == e.day?.day }.flatMap { i in s.q.flatMap { $0.indices.contains(i) ? $0[i] : nil } } }
        VStack(alignment: .leading, spacing: 5) {
            Spacer(minLength: 0)
            Text(e.L("A question from today", "Bugünden bir soru")).font(.su(family == .systemSmall ? 18 : 23)).baslik(e).beyazKenar(e).lineLimit(2).minimumScaleFactor(0.7)
            Text(q ?? e.L("Open the journal once", "Defteri bir kez aç")).font(.gov(family == .systemSmall ? 16 : 19)).beyazKenar(e).lineLimit(5).minimumScaleFactor(0.75).id(c.component(.day, from: e.date))
            Spacer(minLength: 0)
        }.padding(.leading, 5).koyu(e).widgetURL(yol("/journal"))
    }
}
/// chrome buttons: talk, write, draw, a new page of the day
struct YakalaFace: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    func dugme(_ icon: String, _ t: String, _ p: String, main: Bool = false) -> some View {
        Link(destination: yol(p)) { VStack(spacing: 6) {
            ZStack { Kure(e: e, dolu: main, boy: 64, n: Float(t.count)); let g = Image(systemName: icon).font(.system(size: 25, weight: .heavy)); if main { g.foregroundStyle(.white).shadow(color: .black.opacity(0.7), radius: 2, y: 1) } else { g.foregroundStyle(e.murekkep).beyazKenar(e) } }.shadow(color: .black.opacity(0.35), radius: 4, y: 3)
            Text(t).font(.gov(16)).lineLimit(1).minimumScaleFactor(0.8).foregroundStyle(e.murekkep).beyazKenar(e)
        } }.frame(maxWidth: .infinity)
    }
    var body: some View {
        switch family {
        case .accessoryCircular: ZStack { AccessoryWidgetBackground(); Image(systemName: "mic.fill").font(.system(size: 24, weight: .bold)) }.widgetURL(yol("/inbox?say=1"))
        case .systemSmall: VStack(spacing: 0) { Spacer(); dugme("mic.fill", e.L("Talk", "Konuş"), "/inbox?say=1", main: true).scaleEffect(1.3); Spacer() }.widgetURL(yol("/inbox?say=1"))
        default: VStack(alignment: .leading, spacing: 8) { Text(e.L("What’s on your mind?", "Aklında ne var?")).font(.su(26)).lineLimit(1).minimumScaleFactor(0.7).baslik(e).beyazKenar(e); Spacer(minLength: 0)
            HStack(spacing: 0) { dugme("mic.fill", e.L("Talk", "Konuş"), "/inbox?say=1", main: true); dugme("square.and.pencil", e.L("Write", "Yaz"), "/journal"); dugme("paintbrush.pointed.fill", e.L("Draw", "Çiz"), "/journal?draw=1"); dugme("checkmark", e.L("Tasks", "İşler"), "/tasks") } }
        }
    }
}
struct AyWidget: Widget { var body: some WidgetConfiguration { AppIntentConfiguration(kind: "ay", intent: CamSecimi.self, provider: Provider(off: 6, ses: 2)) { e in AyFace(e: e).zemin(e) { Zeminim(e: e) } }.configurationDisplayName(turkish ? "Ay" : "Month").description(turkish ? "Ayın takvimi, dolu günler renkli" : "The month, busy days in colour").supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled() } }
struct SoruWidget: Widget { var body: some WidgetConfiguration { AppIntentConfiguration(kind: "soru", intent: CamSecimi.self, provider: Provider(off: 9, ses: 3)) { e in SoruFace(e: e).zemin(e) { Zeminim(e: e) } }.configurationDisplayName(turkish ? "Günün sorusu" : "Question of the day").description(turkish ? "Dokun, günlüğünde cevapla" : "Touch it and answer in your journal").supportedFamilies([.systemSmall, .systemMedium]).contentMarginsDisabled() } }
struct YakalaWidget: Widget { var body: some WidgetConfiguration { AppIntentConfiguration(kind: "yakala", intent: KupSecimi.self, provider: KupProvider()) { k in KupIci(k: k) }.configurationDisplayName(turkish ? "Konuş ve yaz" : "Talk and write").description(turkish ? "Tek dokunuşla konuş, yaz ya da çiz" : "Talk, write or draw with one touch").supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular]).contentMarginsDisabled() } }
@main struct SuBundle: WidgetBundle { var body: some Widget { SuWidget(); YakalaWidget(); IslerWidget(); KilitWidget(); AyWidget(); SoruWidget(); ArtWidget(); SatoWidget() } }
struct SuWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "gun", intent: CamSecimi.self, provider: Provider()) { e in
            Face(e: e).zemin(e) {
                Zeminim(e: e)
            }
        }
        .configurationDisplayName("SU’rreal").description(Locale.preferredLanguages.first?.hasPrefix("tr") ?? false ? "Bugünün izi ve sıradaki işin" : "Today’s stroke and what comes next")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline]).contentMarginsDisabled()
    }
}

/// The pane stands in the front layer together with the words, so its running lights are ordinary content of the widget.
extension View { func zemin<Z: View>(_ e: Entry, @ViewBuilder _ z: @escaping () -> Z) -> some View { modifier(Zemin(oda: e.oda, z: z)) } }
/// a thin edge behind words; in the clear and tinted looks it would turn into a white fog
struct Kenar: ViewModifier {
    let e: Entry; @Environment(\.widgetRenderingMode) var mod
    @ViewBuilder func body(content: Content) -> some View {
        let c = e.gece ? Color.black : .white
        if mod == .fullColor { content.shadow(color: c.opacity(0.85), radius: 0.8).shadow(color: c.opacity(0.7), radius: 1.6, y: 0.8).shadow(color: c.opacity(0.4), radius: 5) } else { content }
    }
}
/// big words in Gloock, white running into the light tones of the palette and back, as in the Mac tools (mac.css, .pn-b)
struct Baslik: ViewModifier {
    let e: Entry; @Environment(\.widgetRenderingMode) var mod
    @ViewBuilder func body(content: Content) -> some View { if mod == .fullColor { let p = e.acikRenk; content.foregroundStyle(LinearGradient(colors: [.white, p[0], p[3], p[6], .white], startPoint: .leading, endPoint: .trailing)) } else { content } }
}
extension Entry {
    /// the palette as light tones (prizma.ts, `acik`): words in them are readable on every plate
    var acikRenk: [Color] { isik.map { c in var d = c; while d.x * 0.3 + d.y * 0.59 + d.z * 0.11 < 0.74 { d += (V3(repeating: 1) - d) * 0.06 }; return Color(red: Double(d.x), green: Double(d.y), blue: Double(d.z)) } }
}
extension View { func baslik(_ e: Entry) -> some View { modifier(Baslik(e: e)) } }
/// a bar of glass: a row of a list, the name under a picture (the Mac tools' `cubuk`)
struct Cubuk: View {
    let e: Entry
    @Environment(\.displayScale) var olcek
    @Environment(\.widgetRenderingMode) var mod
    var body: some View {
        GeometryReader { z in let w = z.size.width.rounded(.down), h = z.size.height.rounded(.down)
            if mod != .fullColor { Capsule().fill(.white.opacity(0.10)).overlay(Capsule().strokeBorder(.white.opacity(0.7), lineWidth: 1)) }
            else if let (t, l) = Depo.cam(.cubuk, w, h, r: Float(h / 2), k: Float(min(olcek, 3))) {
                ZStack { Image(uiImage: t).resizable(); Sivi(e: e, orta: true).brightness(0.20).saturation(1.3).mask(Image(uiImage: l).resizable()).blendMode(.plusLighter) }.frame(width: w, height: h).shadow(color: .black.opacity(0.28), radius: 2, y: 1.5)
            }
        }
    }
}
/// a round button in polished chrome with a pale face and a dark sign (the Mac tools' `krom`)
struct KromDugme: View {
    let e: Entry, ad: String, boy: CGFloat; var on = false
    @Environment(\.widgetRenderingMode) var mod
    var body: some View {
        let p = e.parlak, k = max(3, boy * 0.13)
        ZStack {
            if mod == .fullColor {
                Circle().fill(AngularGradient(colors: [.white, p[0], p[3], .white, p[1], p[4], p[0], .white], center: .center, angle: .degrees(-110)))
                Circle().strokeBorder(.black.opacity(0.45), lineWidth: 0.6); Circle().inset(by: 0.6).strokeBorder(LinearGradient(colors: [.white.opacity(0.95), .white.opacity(0.1), .white.opacity(0.7)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 0.9)
                Circle().inset(by: k).fill(on ? AnyShapeStyle(LinearGradient(colors: [p[3], p[0]], startPoint: .top, endPoint: .bottom)) : AnyShapeStyle(LinearGradient(colors: [Color(white: 0.99), Color(red: 0.80, green: 0.80, blue: 0.86), Color(white: 0.95)], startPoint: .top, endPoint: .bottom)))
                Circle().inset(by: k - 0.4).strokeBorder(.black.opacity(0.35), lineWidth: 0.7)
            } else { Circle().fill(.white.opacity(0.14)); Circle().strokeBorder(.white, lineWidth: 1.6) }
            Image(systemName: ad).font(.system(size: boy * 0.40, weight: .heavy)).foregroundStyle(mod == .fullColor && !on ? Color(red: 0.09, green: 0.06, blue: 0.16) : .white).shadow(color: .black.opacity(mod == .fullColor && on ? 0.7 : 0), radius: 1)
        }.frame(width: boy, height: boy).shadow(color: .black.opacity(mod == .fullColor ? 0.45 : 0), radius: 2.5, y: 1.5).contentShape(Circle())
    }
}
/// under the clock iOS lets no colour and no glass of ours through; its own dim plate at least keeps the words apart from the photo
extension View { func kilitYuz() -> some View { padding(.horizontal, 8).padding(.vertical, 3).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).background { AccessoryWidgetBackground().clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous)) } } }
/// a picture that keeps its own colours in every look
extension Image { @ViewBuilder func tamRenk() -> some View { if #available(iOS 18.0, *) { widgetAccentedRenderingMode(.fullColor) } else { self } } }
struct Zemin<Z: View>: ViewModifier {
    let oda: Bool
    @ViewBuilder let z: () -> Z
    @Environment(\.widgetFamily) var aile
    @ViewBuilder func body(content: Content) -> some View {
        if [.systemSmall, .systemMedium, .systemLarge].contains(aile) { content.frame(maxWidth: .infinity, maxHeight: .infinity).padding(aile == .systemSmall ? EdgeInsets(top: 15, leading: 17, bottom: 18, trailing: 17) : EdgeInsets(top: 15, leading: 19, bottom: 18, trailing: 19)).background { z() }.containerBackground(for: .widget) { Color.clear } }
        else { content.containerBackground(for: .widget) { Color.clear } }
    }
}
