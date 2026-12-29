// What moves in a widget. iOS runs no code of ours between two moments of the timeline. Lights masked by running timers (until 26 Dec 2026) could only
// jump from step to step, and on the owner's iPhone they flickered. Now every light simply stands somewhere else in the next moment, and iOS itself
// carries it there: that is the one movement in a widget that is drawn at the full speed of the screen. Never a timer as a mask again.
import SwiftUI
import WidgetKit

/// the longest movement iOS allows between two moments
let suzul = Animation.easeInOut(duration: 2)
extension Entry {
    /// counts the palettes, the clock of everything that glides
    var tur: Int { Int((date.timeIntervalSince1970 + 5) / 50) }
    /// a place between -1 and 1, another one in every moment; bounded, so a moment that comes late never makes a light race
    func yer(_ faz: Double = 0) -> Double { sin(Double(tur % 100_000) * 1.1 + faz) }
    /// the palette as a tint for silver: true tones, only the darkest a little lifted so the metal stays metal
    var parlak: [Color] { isik.map { c in let g = c.x * 0.3 + c.y * 0.59 + c.z * 0.11, k = min(max(1, 0.34 / max(g, 0.05)), 2.2); func f(_ v: Float) -> Double { Double(min(1, v * k + 0.05)) }; return Color(red: f(c.x), green: f(c.y), blue: f(c.z)) } }
    /// the same tones as light: full and glowing, never grey, never near black
    var canliRenk: [Color] { isik.map { c in let m = max(c.max(), 0.12); var t = c / m; let u = 1 - t.min(); t = 1 - (1 - t) * min(4, max(1, 0.70 / max(u, 0.05))); func f(_ v: Float) -> Double { Double(min(1, max(0, v))) * 0.98 }; return Color(red: f(t.x), green: f(t.y), blue: f(t.z)) } }
}
/// two lights with coloured tails on the chrome edge; with every palette they glide on along it (nothing passes over the glass itself: owner, 24 Dec)
struct Isiklar: View {
    let e: Entry; var kalin: CGFloat = 1.6
    var body: some View {
        let p = e.parlak, a = p[0], b = p[3]
        GeometryReader { z in
            let d = hypot(z.size.width, z.size.height) + 4
            AngularGradient(stops: [.init(color: .clear, location: 0), .init(color: .clear, location: 0.12), .init(color: a.opacity(0.7), location: 0.25), .init(color: .white, location: 0.31), .init(color: a.opacity(0.5), location: 0.36), .init(color: .clear, location: 0.44), .init(color: .clear, location: 0.62), .init(color: b.opacity(0.7), location: 0.75), .init(color: .white, location: 0.81), .init(color: b.opacity(0.5), location: 0.86), .init(color: .clear, location: 0.94), .init(color: .clear, location: 1)], center: .center)
                .frame(width: d, height: d).rotationEffect(.degrees(100 * e.yer())).position(x: z.size.width / 2, y: z.size.height / 2)
        }.mask(Kose(r: Cam.kose).strokeBorder(.white, lineWidth: kalin)).blendMode(.plusLighter).animation(suzul, value: e.tur)
    }
}
struct Yildiz: Shape { func path(in r: CGRect) -> Path { Path { p in let c = CGPoint(x: r.midX, y: r.midY), k = r.width / 2; for i in 0..<8 { let a = Double(i) * .pi / 4 - .pi / 2, l = i % 2 == 0 ? k : k * 0.13, q = CGPoint(x: c.x + cos(a) * l, y: c.y + sin(a) * l); if i == 0 { p.move(to: q) } else { p.addLine(to: q) } }; p.closeSubpath() } } }
/// a spark on a crystal; with every palette it swells or sinks a little. x, y = its place (0 … 1), an = its own rhythm
struct Kivilcim: View {
    let e: Entry, x: CGFloat, y: CGFloat, an: Double; var boy: CGFloat = 26
    var body: some View {
        let g = 0.5 + 0.5 * e.yer(an)
        GeometryReader { z in
            Yildiz().fill(.white).shadow(color: e.parlak[2], radius: 4).frame(width: boy, height: boy).frame(width: boy * 1.5, height: boy * 1.5)
                .scaleEffect(0.62 + 0.38 * g).opacity(0.35 + 0.45 * g).position(x: z.size.width * x, y: z.size.height * y)
        }.animation(suzul, value: e.tur)
    }
}
/// pictures worked out once and used by every moment of the timeline
enum Depo {
    static var d: [String: UIImage] = [:]
    /// disk: kept as a file too, so a new process does not work the glass out again (it cost seconds of the phone's time at every reload)
    static func al(_ k: String, disk: Bool = false, _ f: () -> UIImage?) -> UIImage? {
        if let i = d[k] { return i }
        let u = disk ? klasor?.appendingPathComponent(ad("\(cizer):" + k)) : nil
        var i = u.flatMap { UIImage(contentsOfFile: $0.path) }
        if i == nil { autoreleasepool { i = f(); if let u, let n = i { try? (k.hasPrefix("top") ? n.pngData() : n.jpegData(compressionQuality: 0.95))?.write(to: u, options: .atomic); i = UIImage(contentsOfFile: u.path) ?? n } } } // from its file it takes up memory only while it is drawn
        if d.count > 110 { d.removeAll() } /* emptied in the middle of a timeline the same glass is stored again for every moment: 22 MB instead of 1 to 2 (27 Dec 2026) */; d[k] = i; return i
    }
    /// raise it whenever Cam.swift paints differently
    static let cizer = 21
    /// the two pictures of a piece of glass (Cam.swift)
    static func cam(_ tur: Parca, _ w: CGFloat, _ h: CGFloat, r: Float, k: Float, dolu: Float = 0, n: Float = 0) -> (UIImage, UIImage)? {
        let a = "cam\(tur)\(w)x\(h):\(k):\(dolu):\(n):\(Duvar.surum)"; var c: (taban: CGImage, isik: CGImage)?, bitti = false
        func yap() { if !bitti { bitti = true; c = Duvar.al().flatMap { camCiz(tur, w: Float(w), h: Float(h), r: r, k: k, resim: $0, dolu: dolu, tohum: n * 0.19) } } }
        guard let t = al("top:" + a, disk: true, { yap(); return c.map { UIImage(cgImage: $0.taban) } }), let l = al("top:i:" + a, disk: true, { yap(); return c.map { UIImage(cgImage: $0.isik) } }) else { return nil }; if bitti { c = nil; Duvar.birak() }
        return (t, l)
    }
    static let klasor: URL? = {
        guard let u = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first?.appendingPathComponent("cam") else { return nil }
        let f = FileManager.default; try? f.createDirectory(at: u, withIntermediateDirectories: true)
        if let l = try? f.contentsOfDirectory(at: u, includingPropertiesForKeys: nil), l.count > 60 { l.forEach { try? f.removeItem(at: $0) } } // only pictures that can be made again
        return u
    }()
    static func ad(_ k: String) -> String { var h: UInt64 = 14695981039346656037; for b in k.utf8 { h = (h ^ UInt64(b)) &* 1099511628211 }; return String(h, radix: 36) }
    /// her drawing, no larger than it is shown
    static func sato(_ en: CGFloat, _ olcek: CGFloat) -> UIImage? {
        let w = min(640, (en * olcek / 40).rounded(.up) * 40) // 640 x 960: a larger picture may be refused (see Art.resim)
        return al("top:sato\(w)", disk: true) { kucukSefer("pencere.png", w * 1.5).map { UIImage(cgImage: $0) } }
    }
}
/// her castle window in a lit room. iOS paints an opaque plate behind every full-colour widget and tells no app what the home screen looks like, so
/// the ground is something of its own: a deep room (`nisCiz`) behind a frame of clear glass (`camCiz`), lit by the window, which stands in front of it.
/// In the "clear" and "tinted" looks iOS takes the ground away and whitens everything but a picture marked .fullColor: there the window alone is
/// handed over as one picture.
struct Sato: View {
    let e: Entry
    @Environment(\.widgetRenderingMode) var mod
    @Environment(\.displayScale) var olcek
    var body: some View {
        let yon = Int(e.date.timeIntervalSince1970 / 50) % 2 == 0 ? 1.0 : -1.0
        GeometryReader { z in
            let h = z.size.height * 0.955
            if mod == .fullColor {
                // the glow the window throws round itself
                Kemer().fill(LinearGradient(colors: [e.parlak[2], e.parlak[0], e.parlak[1]], startPoint: .top, endPoint: .bottom)).frame(width: h * 0.80, height: h * 1.06).blur(radius: h * 0.085).opacity(0.42).blendMode(.plusLighter).position(x: z.size.width / 2, y: z.size.height * 0.48)
                Pencere(e: e, derinlik: 7, canli: true).frame(height: h).frame(width: z.size.width, height: z.size.height)
                    .rotation3DEffect(.degrees(13 * yon), axis: (x: 0.12, y: 1, z: 0), perspective: 0.55).animation(.easeInOut(duration: 2), value: yon)
            } else if let i = resim(h) { Image(uiImage: i).resizable().tamRenk().frame(width: h * 2 / 3, height: h).frame(width: z.size.width, height: z.size.height) }
        }
    }
    /// one picture for six hours: a new one every 400 s made a timeline of 14.7 MB, iOS refused it and the widget stood still for an hour
    @MainActor func resim(_ h: CGFloat) -> UIImage? {
        let t = Date(timeIntervalSince1970: (e.date.timeIntervalSince1970 / 21600).rounded(.down) * 21600), d = Entry(date: t, day: e.day, tr: e.tr, art: e.art, name: e.name, snap: e.snap, ses: e.ses, oda: e.oda)
        return Depo.al("kesik\(h):\(t.timeIntervalSince1970):\(e.art ?? -1)") {
            let r = ImageRenderer(content: Pencere(e: d, derinlik: 7, canli: false).frame(width: h * 2 / 3, height: h).environment(\.displayScale, olcek)); r.scale = min(olcek, 3); return r.uiImage
        }
    }
}
/// the lit room, a look she can choose for every widget (owner, 24 Dec): worked out once in silver (Cam.swift), the palette laid on it, lights running round its frame.
/// Few moving parts on purpose: five widgets with 30 to 45 running timers each were too much for the phone, and its lights stood still.
struct Nis: View {
    let e: Entry; var sato = false
    @Environment(\.displayScale) var olcek
    func ciz(_ w: CGFloat, _ h: CGFloat, _ k: Float, _ tam: CGSize) -> UIImage? {
        Depo.al("nis\(w)x\(h):\(k):\(sato)", disk: true) {
            let p = sato ? tekSefer("pencere.png").flatMap { Resim($0, en: 1000) } : nil
            return nisCiz(w: Float(w), h: Float(h), r: Float(Cam.kose), k: k, pen: sato ? V3(Float(tam.width / 2) - CamYer.sol, Float(tam.height * 0.0225) - CamYer.ust, Float(tam.height * 0.955 / 1.5)) : .zero, sato: p).flatMap { UIImage(cgImage: $0).jpegData(compressionQuality: 0.93) }.flatMap { UIImage(data: $0) }
        }
    }
    var body: some View {
        GeometryReader { z in
            let o = Cam.on, w = z.size.width - o.leading - o.trailing, h = z.size.height - o.top - o.bottom
            ZStack {
                if let i = ciz(w, h, Float(min(olcek, 3)), z.size) {
                    ZStack { Image(uiImage: i).resizable(); Sivi(e: e).brightness(0.38).saturation(1.6).blendMode(.multiply)
                        Image(uiImage: i).resizable().contrast(1.7).opacity(0.12).blendMode(.screen) // the hottest lights stay white
                    }.clipShape(Kose(r: Cam.kose)).padding(o)
                }
                Cam(e: e, acik: true) // the glass in front of the room
            }.compositingGroup()
        }.animation(.easeInOut(duration: 2), value: anki(e.date))
    }
}
/// the room lies in the front layer too: a containerBackground is lit up to grey by iOS 27 and its edge would show
struct SatoZemin: View { let e: Entry; @Environment(\.widgetRenderingMode) var mod; var body: some View { Sato(e: e).background { if mod == .fullColor { if e.oda { Nis(e: e, sato: true) } else { Cam(e: e) } } } } }
struct SatoWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "sato", intent: SatoSecimi.self, provider: Provider(off: 5, ses: 4)) { e in SatoZemin(e: e).containerBackground(for: .widget) { LinearGradient(colors: e.derin, startPoint: .topLeading, endPoint: .bottomTrailing) }.widgetURL(yol("/gallery")) }
            .configurationDisplayName(turkish ? "Şato penceresi" : "Castle window").description(turkish ? "Penceren tek başına, ışıkları hareketli" : "Your window on its own, with moving light")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge]).contentMarginsDisabled()
    }
}
