// "What's on your mind?" as the owner chose it (25 Dec 2026): cubes of crystal shoot out of a deep room, over its chrome frame.
// Ready painted pictures (Su19/docs/widget-denemeleri: sahne4.js, yap4.py) with her fixed colours, so this look does not follow the palette clock.
// Beside the frame they are see-through; the words are their own picture, one for each language.
import AppIntents
import SwiftUI
import WidgetKit

enum KupGorunum: String, AppEnum {
    case kup, cam, oda
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Görünüm · Look"
    static let caseDisplayRepresentations: [KupGorunum: DisplayRepresentation] = [.kup: "Taşan küpler · Cubes", .cam: "Düz cam · Glass", .oda: "Işıklı oda · Lit room"]
}
struct KupSecimi: Secim {
    static let title: LocalizedStringResource = "Görünüm · Look"
    @Parameter(title: "Görünüm · Look", default: .kup) var bakis: KupGorunum
    var gorunum: Gorunum { bakis == .oda ? .oda : .cam }
}
struct KupEntry: TimelineEntry { let e: Entry, kup: Bool; var date: Date { e.date } }
struct KupProvider: AppIntentTimelineProvider {
    let p = Provider<KupSecimi>(off: 12, ses: 5)
    func placeholder(in c: Context) -> KupEntry { KupEntry(e: p.placeholder(in: c), kup: true) }
    func snapshot(for i: KupSecimi, in c: Context) async -> KupEntry { KupEntry(e: await p.snapshot(for: i, in: c), kup: i.bakis == .kup) }
    func timeline(for i: KupSecimi, in c: Context) async -> Timeline<KupEntry> {
        // the cubes never change: one moment is enough (a new one only for the language of the journal)
        if i.bakis == .kup { return Timeline(entries: [KupEntry(e: p.entry(.now, p.snap(), i), kup: true)], policy: .after(.now + 6 * 3600)) }
        let t = await p.timeline(for: i, in: c); return Timeline(entries: t.entries.map { KupEntry(e: $0, kup: false) }, policy: t.policy)
    }
}

/// where the cubes stand, as shares of the picture: x, y, width, height (from yer.json)
private let genis: [CGRect] = [CGRect(x: 0, y: 0.42, width: 0.266, height: 0.58), CGRect(x: 0.266, y: 0.50, width: 0.240, height: 0.50), CGRect(x: 0.506, y: 0.49, width: 0.236, height: 0.51), CGRect(x: 0.742, y: 0.46, width: 0.258, height: 0.54)]
private let dar: [CGRect] = [CGRect(x: 0, y: 0, width: 0.5, height: 0.5), CGRect(x: 0.5, y: 0, width: 0.5, height: 0.5), CGRect(x: 0, y: 0.5, width: 0.5, height: 0.5), CGRect(x: 0.5, y: 0.5, width: 0.5, height: 0.5)]

struct KupFace: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    /// cubes and words as one plain picture, drawn on the phone and kept as a file like the glass of the other tools
    /// (the packed PNG of the bundle, handed over as it is, stayed an empty box on the owner's iPhone, 26 Dec 2026)
    static func resim(_ ad: String, _ dil: String) -> UIImage? {
        Depo.al("top:kup2:" + ad + dil, disk: true) {
            guard let a = tekSefer(ad + ".png") else { return nil }
            let q = CGRect(x: 0, y: 0, width: a.width, height: a.height), f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = false; f.preferredRange = .standard
            return UIGraphicsImageRenderer(size: q.size, format: f).image { _ in UIImage(cgImage: a).draw(in: q); if let y = tekSefer(ad + dil + ".png") { UIImage(cgImage: y).draw(in: q) } }
        }
    }
    var body: some View {
        let kucuk = family == .systemSmall, ad = kucuk ? "kup-kucuk" : "kup-genis"
        let ne = [(e.L("Talk", "Konuş"), "/inbox?say=1"), (e.L("Write", "Yaz"), "/journal"), (e.L("Draw", "Çiz"), "/journal?draw=1"), (e.L("Tasks", "İşler"), "/tasks")]
        GeometryReader { z in
            ZStack(alignment: .topLeading) {
                Group {
                    if let a = KupFace.resim(ad, e.tr ? "-tr" : "-en") { Image(uiImage: a).resizable().tamRenk() }
                }.frame(width: z.size.width, height: z.size.height).accessibilityHidden(true)
                ForEach(0..<4, id: \.self) { i in
                    let q = (kucuk ? dar : genis)[i]
                    Link(destination: yol(ne[i].1)) { Color.white.opacity(0.001).contentShape(Rectangle()) }.accessibilityLabel(ne[i].0)
                        .frame(width: q.width * z.size.width, height: q.height * z.size.height).offset(x: q.minX * z.size.width, y: q.minY * z.size.height)
                }
            }
        }
    }
}
/// beside the frame lies her wallpaper, as round the other tools (the clear and tinted looks take it away and put their own glass there)
struct KupArka: View {
    @Environment(\.widgetFamily) var family
    static func duvar(_ oran: CGFloat) -> UIImage? { Depo.al("kup-duvar\(Int(oran * 10)):" + Duvar.surum) {
        guard let i = Duvar.kucuk else { return nil }; let w: CGFloat = 420, h = w / oran, k = max(w / i.size.width, h / i.size.height), f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true
        return UIGraphicsImageRenderer(size: CGSize(width: w, height: h), format: f).image { _ in i.draw(in: CGRect(x: (w - i.size.width * k) / 2, y: (h - i.size.height * k) / 2, width: i.size.width * k, height: i.size.height * k)) }
    } }
    var body: some View { ZStack { Color.black; if !Duvar.siyah, let i = KupArka.duvar(family == .systemSmall ? 1 : family == .systemLarge ? 0.95 : 2.14) { Image(uiImage: i).resizable() } } }
}
/// the cubes stand to the very edge of the widget; every other look keeps the margins of the other tools
struct KupIci: View {
    let k: KupEntry
    @Environment(\.widgetFamily) var family
    var body: some View {
        if k.kup && family != .accessoryCircular { KupFace(e: k.e).widgetURL(yol(family == .systemSmall ? "/inbox?say=1" : "/inbox")).containerBackground(for: .widget) { KupArka() } }
        else { YakalaFace(e: k.e).zemin(k.e) { Zeminim(e: k.e) } }
    }
}
