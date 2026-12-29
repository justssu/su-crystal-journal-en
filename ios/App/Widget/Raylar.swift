// "Tasks" as the owner chose it (28 Dec 2026): lanes between twisted rails of chrome, each a whirl of balls that falls into a deep hole. In each lane a marble of glass waits on the left; when
// the task is done it rolls over the words, goes round the hole and out to the right. All of it wears the liquid of the notebook, in the very tones of the other widgets, and changes with them.
// The pictures hold only light: how much of the liquid each dot throws back (-isik) and what shines by itself (-bos). docs/widget-denemeleri/kure-6/girdap/isin/tel.cjs paints them with the Mac's shaders
import AppIntents
import SwiftUI
import WidgetKit

enum IslerGorunum: String, AppEnum {
    case ray, cam, oda
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Görünüm · Look"
    static let caseDisplayRepresentations: [IslerGorunum: DisplayRepresentation] = [.ray: "Raylar · Rails", .cam: "Düz cam · Glass", .oda: "Işıklı oda · Lit room"]
}
struct IslerSecimi: Secim {
    static let title: LocalizedStringResource = "Görünüm · Look"
    @Parameter(title: "Görünüm · Look", default: .ray) var bakis: IslerGorunum
    var gorunum: Gorunum { bakis == .oda ? .oda : .cam }
}

/// where everything stands, in points of the picture (the same numbers as in tel.cjs). hx = the hole, tur = how wide the marble goes round it, cer = the frame, kose = its corners
struct RayYer {
    let ad: String, w: CGFloat, h: CGFloat, ilk: CGFloat, ara: CGFloat, n: Int, ic: ClosedRange<CGFloat>, sol: CGFloat, sag: CGFloat, r: CGFloat, ray: CGFloat, kap: (x0: CGFloat, x1: CGFloat, y: CGFloat, h: CGFloat), top: CGPoint?, yazi: CGFloat, hx: CGFloat, tur: CGFloat, cer: CGRect, kose: CGFloat
    static let buyuk = RayYer(ad: "ray", w: 338, h: 354, ilk: 75, ara: 50, n: 5, ic: 17...321, sol: 43, sag: 295, r: 17, ray: 6, kap: (25, 271, 42, 16), top: CGPoint(x: 297, y: 42), yazi: 20, hx: 226, tur: 25, cer: CGRect(x: 8, y: 6, width: 322, height: 338), kose: 36)
    static let genis = RayYer(ad: "rayg", w: 338, h: 158, ilk: 52, ara: 42, n: 2, ic: 15...323, sol: 38, sag: 300, r: 15, ray: 4.6, kap: (23, 273, 32, 13), top: CGPoint(x: 299, y: 32), yazi: 19, hx: 226, tur: 21, cer: CGRect(x: 6, y: 5, width: 326, height: 148), kose: 28)
    static let kucuk = RayYer(ad: "rayk", w: 158, h: 158, ilk: 52, ara: 42, n: 2, ic: 14...144, sol: 34, sag: 124, r: 14, ray: 4.6, kap: (22, 136, 32, 13), top: nil, yazi: 16, hx: 100, tur: 17, cer: CGRect(x: 5, y: 5, width: 148, height: 148), kose: 28)
    static func al(_ f: WidgetFamily) -> RayYer { f == .systemSmall ? kucuk : f == .systemLarge ? buyuk : genis }
}
/// the way of the marble in three parts, two seconds in all, which is what iOS allows: over the words, round the hole, out to the right. Undone, the same way back
enum RayYol {
    /// one step of the way: where it begins and how long it takes. Back is the same film run backwards. All of it ends within the 2 s iOS allows
    static func adim(_ on: Bool, _ bas: Double, _ sure: Double, _ c: (Double, Double, Double, Double) = (0, 0, 1, 1)) -> Animation {
        (on ? Animation.timingCurve(c.0, c.1, c.2, c.3, duration: sure) : .timingCurve(1 - c.2, 1 - c.3, 1 - c.0, 1 - c.1, duration: sure)).delay(on ? bas : 1.98 - bas - sure)
    }
    static let gel = 0.86, tur = 0.76 // over the words; twice round the hole
    static let salin = (0.364, 0.0, 0.636, 1.0), cik = (0.39, 0.575, 0.565, 1.0)
    static func soz(_ on: Bool, _ kat: Double = 1) -> Animation { .linear(duration: gel * kat).delay(on ? 0 : 1.98 - gel * kat) }
}
/// the way of the marble: over the words, over the rim of the hole, twice round it, and out to the right. Every step is made of turns: iOS adds up `offset`s and moves the sum with the innermost
/// animation only (the marble waited on the left and then leapt), `transformEffect` jumps, and `geometryGroup` works in an app but stays stuck in a widget (28 Dec 2026)
struct RayGit: ViewModifier {
    let on: Bool, boy: CGFloat, git: CGFloat, son: CGFloat, tx: CGFloat, ty: CGFloat
    func body(content c: Content) -> some View {
        let g = RayYol.gel, t = RayYol.tur, k = tx / ty, y1 = RayYol.adim(on, g - 0.34, 0.34, RayYol.salin), y2 = RayYol.adim(on, g + t, 0.36, RayYol.salin)
        return c.scaleEffect(on ? 0.56 : 1).animation(y1, value: on).scaleEffect(on ? 1 / 0.56 : 1).animation(y2, value: on)
            // round the hole, which lies just below: a circle pressed flat, and turned back in itself so its light stays upright
            .scaleEffect(x: 1, y: k).rotationEffect(.degrees(on ? -720 : 0)).rotationEffect(.degrees(on ? 720 : 0), anchor: UnitPoint(x: 0.5, y: 0.5 + tx / boy)).scaleEffect(x: 1, y: 1 / k).animation(RayYol.adim(on, g, t), value: on)
            .modifier(RayKay(x: git, on: on, boy: boy, a: RayYol.soz(on))).modifier(RayKay(y: -ty, on: on, boy: boy, a: y1))
            .modifier(RayKay(y: ty, on: on, boy: boy, a: y2)).modifier(RayKay(x: son, on: on, boy: boy, a: RayYol.adim(on, g + t, 0.36, RayYol.cik)))
    }
}
/// one shift: a hair's turn round a point very far away, and the same turn back in itself
struct RayKay: ViewModifier {
    var x: CGFloat = 0, y: CGFloat = 0; let on: Bool, boy: CGFloat, a: Animation
    func body(content: Content) -> some View {
        // far enough that the way looks straight. To the left the point lies above, to the right below, so there and back cancel out
        let uzak: CGFloat = 20_000, v = x + y, w = Angle(radians: on ? asin(Double(abs(v) / uzak)) : 0), k = (v < 0 ? -uzak : uzak) / boy
        return content.rotationEffect(-w).rotationEffect(w, anchor: x != 0 ? UnitPoint(x: 0.5, y: 0.5 + k) : UnitPoint(x: 0.5 - k, y: 0.5)).animation(a, value: on)
    }
}
/// a window that goes along with the marble, at the same pace; what is seen through it stands still. Plain shifts here: carried by turns the words came to rest 2 points beside their place in some lanes
struct RayPencere: ViewModifier {
    let on: Bool, x0: CGFloat, x1: CGFloat, h: CGFloat, yol: CGFloat, a: Animation
    func body(content: Content) -> some View {
        content.offset(x: -x0).offset(x: on ? -yol : 0).animation(a, value: on).frame(width: x1 - x0, height: h, alignment: .topLeading).clipped().offset(x: x0).offset(x: on ? yol : 0).animation(a, value: on)
    }
}

/// the liquid of the notebook in the tones of the other widgets (sivi.png), as bright as balls need it that are in shadow for the half of them. The colours stay the same, only their light grows
struct RaySivi: View {
    let e: Entry, oran: CGFloat
    static func parca(_ p: Int, _ s: Int, _ oran: CGFloat) -> UIImage? {
        Depo.al("raysivi\(p):\(s):\(Int(oran * 20))") {
            guard let c = Sivi.parca(p, s, oran)?.cgImage else { return nil }; let w = c.width, h = c.height; var d = [UInt8](repeating: 255, count: w * h * 4)
            return d.withUnsafeMutableBytes { b -> UIImage? in
                guard let g = CGContext(data: b.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
                g.draw(c, in: CGRect(x: 0, y: 0, width: w, height: h)); let q = b.bindMemory(to: UInt8.self)
                for i in stride(from: 0, to: w * h * 4, by: 4) { let m = Float(max(q[i], q[i + 1], q[i + 2], 13)), k = min(1.62, 247 / m); for j in 0..<3 { q[i + j] = UInt8(min(255, Float(q[i + j]) * k)) } }
                return g.makeImage().map { UIImage(cgImage: $0) }
            }
        }
    }
    /// the new one lies ready underneath, the old one fades away over it (as in `Sivi`)
    var body: some View { ZStack { if let i = RaySivi.parca(anki(e.date), e.ses, oran) { Image(uiImage: i).resizable().interpolation(.high).id(e.tur).zIndex(-Double(e.tur % 100_000)).transition(.asymmetric(insertion: .identity, removal: .opacity)) } }.animation(suzul, value: e.tur) }
}
/// the whole ground: frame, rods, head and whirls in the light of the liquid
struct RayZemin: View {
    let e: Entry, y: RayYer, tam: CGSize
    @Environment(\.widgetRenderingMode) var mod
    /// in the clear and tinted looks iOS takes no layers: there it is one finished picture, with the liquid of the day
    static func tek(_ y: RayYer, _ p: Int, _ s: Int) -> UIImage? {
        Depo.al("raytek3\(y.ad):\(p)", disk: true) {
            guard let l = RaylarFace.resim(y.ad + "-isik"), let b = RaylarFace.resim(y.ad + "-bos"), let z = RaySivi.parca(p, s, y.w / y.h) else { return nil }
            let q = CGRect(origin: .zero, size: l.size), f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true; f.preferredRange = .standard
            return UIGraphicsImageRenderer(size: q.size, format: f).image { _ in z.draw(in: q); l.draw(in: q, blendMode: .multiply, alpha: 1); b.draw(in: q, blendMode: .plusLighter, alpha: 1) }
        }
    }
    var body: some View {
        let a = tam.width / y.w, b = tam.height / y.h
        Group {
            if mod != .fullColor { if let i = RayZemin.tek(y, anki(Date(timeIntervalSince1970: (e.date.timeIntervalSince1970 / 86400).rounded(.down) * 86400)), e.ses) { Image(uiImage: i).resizable().tamRenk() } }
            else if let l = RaylarFace.resim(y.ad + "-isik"), let s = RaylarFace.resim(y.ad + "-bos") { ZStack { RaySivi(e: e, oran: y.w / y.h); Image(uiImage: l).resizable().blendMode(.multiply); Image(uiImage: s).resizable().blendMode(.plusLighter) }.compositingGroup() }
        }.frame(width: tam.width, height: tam.height).mask(alignment: .topLeading) { RoundedRectangle(cornerRadius: y.kose * min(a, b)).frame(width: y.cer.width * a, height: y.cer.height * b).offset(x: y.cer.minX * a, y: y.cer.minY * b) }
    }
}
/// a marble of glass. The ribbon in it turns as it rolls, and a little with every new palette while it waits; the light on the glass stays where the window is
struct RayBilye: View {
    let e: Entry, y: RayYer, i: Int, on: Bool, m: CGFloat, x: CGFloat
    @Environment(\.widgetRenderingMode) var mod
    static func hucre(_ k: Int) -> UIImage? { Depo.al("top:ray3:h\(k)", disk: true) { RaylarFace.resim("ray-top")?.cgImage?.cropping(to: CGRect(x: 160 * k, y: 0, width: 160, height: 160)).map { UIImage(cgImage: $0) } } }
    @ViewBuilder func h(_ k: Int) -> some View { if let i = RayBilye.hucre(k) { Image(uiImage: i).resizable().tamRenk().contentTransition(.identity) } }
    /// the colour of the liquid where the marble lies, as full as glass makes it. One tint, not a masked piece of the liquid: every layer is stored again for every moment (see `yazi`)
    static var tonlar: [String: Color] = [:]
    var ton: Color {
        let p = anki(e.date), ad = "\(p):\(e.ses):\(y.ad):\(i)"; if let c = RayBilye.tonlar[ad] { return c }
        guard let c = RaySivi.parca(p, e.ses, y.w / y.h)?.cgImage else { return .white }; var d = [UInt8](repeating: 0, count: 4)
        let u = CGPoint(x: CGFloat(c.width) * y.sol / y.w, y: CGFloat(c.height) * (y.ilk + y.ara * (CGFloat(i) + 0.5)) / y.h)
        guard let q = c.cropping(to: CGRect(x: u.x.rounded(.down), y: min(u.y.rounded(.down), CGFloat(c.height - 1)), width: 1, height: 1)), let g = CGContext(data: &d, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return .white }
        g.draw(q, in: CGRect(x: 0, y: 0, width: 1, height: 1)); let r = Color(red: Double(d[0]) / 255, green: Double(d[1]) / 255, blue: Double(d[2]) / 255); RayBilye.tonlar[ad] = r; return r
    }
    @ViewBuilder func renk(_ k: Int) -> some View { if let j = RayBilye.hucre(k) { Image(uiImage: j).renderingMode(.template).resizable().foregroundStyle(ton).contentTransition(.identity) } }
    var body: some View {
        let boy = 40 / 17 * y.r * m, tam = mod == .fullColor, donus = Double(i) * 66 - 20 + Double(e.tur % 10_000) * 55
        ZStack {
            Circle().fill(tam ? ton : .white).overlay(Circle().fill(Color(red: 0.05, green: 0.04, blue: 0.1).opacity(0.72))).padding(boy * 0.09) // never see-through, whatever iOS melts above it
            h(0); if tam { renk(1) }
            ZStack { h(2); if tam { renk(3) } }.rotationEffect(.degrees(donus)).animation(suzul, value: e.tur)
                .rotationEffect(.degrees(on ? 900 : 0)).animation(.easeInOut(duration: 1.98), value: on)
            h(4)
        }.frame(width: boy, height: boy).compositingGroup()
    }
}

/// a lane as a plain button, not a switch: a switch shows its second face at once and melts it over the first, then the new list cuts in = the glassy marble and the leap she saw (28 Dec 2026). So the marble moves once, when the new list is there
struct RaySatir<V: View>: View {
    let g: Gorev, kart: Bool; @ViewBuilder let yuz: (Bool) -> V
    var body: some View { Group { if kart { Button(intent: KilitIsaretIntent(g.id)) { yuz(g.b != nil).contentShape(Rectangle()) } } else { Button(intent: IsaretIntent(g.id)) { yuz(g.b != nil).contentShape(Rectangle()) } } }.buttonStyle(RayDur()).accessibilityLabel(g.t).accessibilityAddTraits(g.b != nil ? .isSelected : []) }
}
/// no fading while it is pressed
struct RayDur: ButtonStyle { func makeBody(configuration c: Configuration) -> some View { c.label } }

struct RaylarFace: View {
    let k: IslerEntry
    @Environment(\.widgetFamily) var family
    @Environment(\.widgetRenderingMode) var mod
    @Environment(\.displayScale) var olcek
    var e: Entry { k.e }
    /// drawn on the phone once and kept as a file, like the cubes (the packed PNG itself stayed an empty box on the owner's iPhone, 26 Dec 2026)
    static func resim(_ ad: String) -> UIImage? {
        Depo.al((ad == "ray-top" ? "top:ray6:" : "ray6:") + ad, disk: true) { // the large ones have no clear parts: kept as JPEG they weigh a quarter
            guard let a = tekSefer(ad + ".png") else { return nil }
            let q = CGRect(x: 0, y: 0, width: a.width, height: a.height), f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = ad != "ray-top"; f.preferredRange = .standard
            return UIGraphicsImageRenderer(size: q.size, format: f).image { _ in UIImage(cgImage: a).draw(in: q) }
        }
    }
    var body: some View {
        let y = RayYer.al(family), small = family == .systemSmall, l = small ? IsDepo.once(k.l, e.date) : k.l, ilk = small ? 0 : IsDepo.sayfa(l.count, y.n), g = Array(l.dropFirst(ilk).prefix(y.n))
        GeometryReader { z in
            let a = z.size.width / y.w, b = z.size.height / y.h, m = min(a, b)
            ZStack(alignment: .topLeading) {
                hale(y, a, b); RayZemin(e: e, y: y, tam: z.size).accessibilityHidden(true)
                bas(y, l.count, ilk, m).frame(width: (y.kap.x1 - y.kap.x0) * a, height: y.kap.h * 2 * b).offset(x: y.kap.x0 * a, y: (y.kap.y - y.kap.h) * b)
                if let t = y.top { kilit(m).position(x: t.x * a, y: t.y * b) }
                ForEach(Array(g.enumerated()), id: \.element.id) { i, g in
                    sira(y, i, g, z.size, a, b, m).frame(width: (y.ic.upperBound - y.ic.lowerBound) * a, height: y.ara * b, alignment: .topLeading).offset(x: y.ic.lowerBound * a, y: (y.ilk + y.ara * CGFloat(i)) * b)
                }
                if g.isEmpty {
                    Text(bosSoz(e.tr)).font(.gov(min(17, y.yazi) * m)).lineLimit(2).minimumScaleFactor(0.75).multilineTextAlignment(.leading).hale().modifier(RayGol())
                        .frame(width: (y.ic.upperBound - y.ic.lowerBound - 24) * a, height: (y.ara - 2 * y.ray - 3) * b, alignment: .leading).offset(x: (y.ic.lowerBound + 12) * a, y: (y.ilk + y.ray + 1.5) * b)
                }
            }
        }.foregroundStyle(.white)
    }
    /// the tray in the head: touch it and the small writing box opens. At its end how many are left, and the way up and down
    func bas(_ y: RayYer, _ n: Int, _ ilk: Int, _ m: CGFloat) -> some View {
        let kalan = k.l.filter { $0.b == nil }.count, small = y.top == nil
        return HStack(spacing: 0) {
            Button(intent: YazIntent()) {
                HStack(spacing: 7 * m) { Image(systemName: "plus").font(.system(size: (small ? 14 : 16) * m, weight: .black)); Text(small ? e.L("New task", "Yeni görev") : e.L("Write a new task", "Yeni görev yaz")).font(.gov((small ? 14 : 16) * m)).lineLimit(1).minimumScaleFactor(0.75); Spacer(minLength: 0) }.shadow(color: .black.opacity(0.75), radius: 2)
                    .padding(.leading, (small ? 11 : 14) * m).padding(.trailing, (small ? 11 : 2) * m).frame(maxHeight: .infinity).contentShape(Rectangle())
            }.buttonStyle(.plain).accessibilityLabel(e.L("Write a task", "İş yaz"))
            if !small {
                if kalan > 0 { Text("\(kalan)").font(.gov(15 * m)).shadow(color: .black.opacity(0.75), radius: 2).lineLimit(1).fixedSize().padding(.trailing, (n > y.n ? 3 : 14) * m).accessibilityLabel(e.L("\(kalan) tasks left", "\(kalan) iş kaldı")) }
                Oklar(bas: ilk, boy: y.n, n: n, kart: k.kilitte, tr: e.tr).padding(.trailing, n > y.n ? 6 * m : 0)
            }
        }
    }
    /// the ball of chrome: lays the list on the lock screen
    func kilit(_ m: CGFloat) -> some View {
        Button(intent: KilitIntent()) { Image(systemName: k.kilitte ? "lock.fill" : "lock.open.fill").font(.system(size: 13 * m, weight: .black)).foregroundStyle(Color(red: 0.04, green: 0.03, blue: 0.13)).shadow(color: .white, radius: 0.8).shadow(color: .white, radius: 0.8).frame(width: 40 * m, height: 40 * m).contentShape(Rectangle()) }
            .buttonStyle(.plain).accessibilityLabel(k.kilitte ? e.L("Take off the Lock Screen", "Kilit ekranından kaldır") : e.L("Show on the Lock Screen", "Kilit ekranında göster"))
    }
    /// one lane. The switch is as wide as the part she may touch; in the moment of the tick the lit lane is laid over the small buttons beside it, so the marble never meets them
    @ViewBuilder func sira(_ y: RayYer, _ i: Int, _ g: Gorev, _ tam: CGSize, _ a: CGFloat, _ b: CGFloat, _ m: CGFloat) -> some View {
        let w = (y.ic.upperBound - y.ic.lowerBound) * a, h = y.ara * b, son = y.top != nil && g.b == nil
        ZStack(alignment: .topLeading) {
            if son { SonDugmeler(g: g, kart: k.kilitte, tr: e.tr).shadow(color: .black.opacity(0.9), radius: 1.5).transition(.asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.3).delay(1.6)), removal: .opacity.animation(.easeOut(duration: 0.3)))).frame(height: h - 2 * y.ray * b).offset(x: w - 68 - 9 * a, y: y.ray * b) }
            RaySatir(g: g, kart: k.kilitte) { on in
                Color.clear.frame(width: son ? w - 68 - 9 * a : w, height: h).overlay(alignment: .topLeading) { serit(y, i, g, on, son, tam, a, b, m).frame(width: w, height: h, alignment: .topLeading).allowsHitTesting(false) }
            }
        }
    }
    /// the light the tool throws to the lower left, as the glass ones do: it is seen in the rim round the frame
    @ViewBuilder func hale(_ y: RayYer, _ a: CGFloat, _ b: CGFloat) -> some View {
        if mod == .fullColor { RaySivi(e: e, oran: y.w / y.h).frame(width: y.w * a, height: y.h * b).mask(alignment: .topLeading) { RoundedRectangle(cornerRadius: y.kose * a).frame(width: y.cer.width * a, height: y.cer.height * b).offset(x: (y.cer.minX - 4) * a, y: (y.cer.minY + 5) * b).blur(radius: 4) }.opacity(0.85).accessibilityHidden(true) }
    }
    /// her words, white on a soft dark ground: large in one line, or small in two. One picture for all moments: as live words, three times in every lane and every moment, the large widget
    /// weighed 16 MB; iOS takes about 8 and left it white (28 Dec 2026)
    static func yazi(_ t: String, _ boy: CGFloat, _ az: CGFloat, _ en: CGFloat, _ cizik: Bool, _ k: CGFloat, yer: Bool = false) -> UIImage? {
        Depo.al("ad5\(t):\(boy):\(az):\(Int(en)):\(cizik):\(k):\(yer)") {
            func soz(_ z: CGFloat, _ iki: Bool) -> NSAttributedString {
                let p = NSMutableParagraphStyle(); p.lineBreakMode = iki ? .byWordWrapping : .byClipping; if iki { p.maximumLineHeight = z * 1.17; p.minimumLineHeight = z * 1.17 }
                var o: [NSAttributedString.Key: Any] = [.font: UIFont(name: "Gloock-Regular", size: z) ?? .boldSystemFont(ofSize: z), .foregroundColor: UIColor.white, .paragraphStyle: p]
                if cizik { o[.strikethroughStyle] = NSUnderlineStyle.thick.rawValue; o[.strikethroughColor] = UIColor.white }; return NSAttributedString(string: t, attributes: o)
            }
            var a = soz(boy, false), o = a.size(); if o.width > en { a = soz(az, true); o = a.boundingRect(with: CGSize(width: en, height: az * 2.4), options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], context: nil).size; o.height = min(o.height, az * 2.36) }
            let w = min(en, ceil(o.width) + 1), h = ceil(o.height), pay: CGFloat = 10, f = UIGraphicsImageRendererFormat(); f.scale = k; f.opaque = false; f.preferredRange = .standard; let koyu = UIColor(red: 0.03, green: 0.01, blue: 0.08, alpha: 1)
            return UIGraphicsImageRenderer(size: CGSize(width: w + 2 * pay, height: h + 2 * pay), format: f).image { c in let g = c.cgContext, q = CGRect(x: pay, y: pay, width: w, height: h), uzak: CGFloat = 2000
                if yer { g.saveGState(); g.setShadow(offset: CGSize(width: uzak * k, height: 0), blur: 9 * k, color: koyu.withAlphaComponent(0.54).cgColor); UIColor.black.setFill(); UIBezierPath(roundedRect: q.insetBy(dx: -3, dy: 2).offsetBy(dx: -uzak, dy: 0), cornerRadius: 10).fill(); g.restoreGState(); return } // the soft ground is a picture of its own that stands still: cut by the window that goes with the marble it was seen as a glassy box (28 Dec 2026)
                for (bul, al) in [(2.4, 0.7), (1.4, 0.95)] { g.saveGState(); g.setShadow(offset: CGSize(width: 0, height: 0.5 * k), blur: bul * k, color: koyu.withAlphaComponent(al).cgColor); a.draw(with: q, options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], context: nil); g.restoreGState() }
            }
        }
    }
    /// the soft dark ground of the words, under everything that moves
    @ViewBuilder func yer(_ y: RayYer, _ g: Gorev, _ m: CGFloat, _ en: CGFloat, _ w: CGFloat, _ h: CGFloat) -> some View {
        if let i = RaylarFace.yazi(g.t, y.yazi * m, (y.ara >= 50 ? 15 : 14) * m, en, false, 1, yer: true) { Image(uiImage: i).tamRenk().contentTransition(.identity).fixedSize().offset(x: -10).frame(width: w, height: h, alignment: .leading).accessibilityHidden(true) }
    }
    /// placed so that the words, not the soft ground round them, begin at the left edge
    @ViewBuilder func ad(_ y: RayYer, _ g: Gorev, _ m: CGFloat, _ en: CGFloat, _ w: CGFloat, _ h: CGFloat, _ cizik: Bool) -> some View {
        if let i = RaylarFace.yazi(g.t, y.yazi * m, (y.ara >= 50 ? 15 : 14) * m, en, cizik, min(olcek, 3)) { Image(uiImage: i).tamRenk().contentTransition(.identity).fixedSize().offset(x: -10).frame(width: w, height: h, alignment: .leading) }
    }
    func serit(_ y: RayYer, _ i: Int, _ g: Gorev, _ on: Bool, _ son: Bool, _ tam: CGSize, _ a: CGFloat, _ b: CGFloat, _ m: CGFloat) -> some View {
        let sol = y.ic.lowerBound, w = (y.ic.upperBound - sol) * a, h = y.ara * b, gitti = on && (g.n == "sil" || g.n == "yarin"), bitti = on && !gitti, r = y.r * m
        let bos = 10 * a, bas = (y.sol - sol) * a + r + 7 * m, en = w - bas - (y.top == nil ? bos : 68 + 12 * a), git = (y.hx - y.sol) * a, tur = y.tur * a
        // the marble's place while it is over the words. The letters keep their shape: ahead of it they are plain, behind it crossed out, and the change lies hidden under the glass (squashed letters were refused, 29 Dec 2026)
        func pen(_ x0: CGFloat, _ x1: CGFloat) -> RayPencere { RayPencere(on: on, x0: x0 + (y.sol - sol) * a, x1: x1 + (y.sol - sol) * a, h: h, yol: w, a: RayYol.soz(on, w / git)) }
        return ZStack(alignment: .topLeading) {
            Rectangle().fill(Color(red: 0.02, green: 0.016, blue: 0.055)).opacity(on ? 0.42 : 0).animation(.easeInOut(duration: 0.6).delay(on ? 1.2 : 0.2), value: on).frame(width: w - 9 * a, height: h - 2 * y.ray * b).offset(x: 4.5 * a, y: y.ray * b)
            if gitti { GeriSoz(g: g, tr: e.tr, boy: min(16, y.yazi) * m).hale().modifier(RayGol()).padding(.horizontal, bos).frame(width: w, height: h).transition(gel) } else { Group {
                yer(y, g, m, en, w, h).offset(x: on ? bos : bas).animation(.easeInOut(duration: 0.5).delay(on ? 1.46 : 0.1), value: on)
                ad(y, g, m, en, w, h, false).offset(x: bas).modifier(pen(0, 2 * w))
                ad(y, g, m, en, w, h, true).offset(x: on ? bos : bas).animation(.easeInOut(duration: 0.5).delay(on ? 1.46 : 0.1), value: on).modifier(pen(-2 * w, 0)).accessibilityHidden(true)
                RayBilye(e: e, y: y, i: i, on: on, m: m, x: on ? y.sag : y.sol)
                    .modifier(RayGit(on: on, boy: 40 / 17 * r, git: git, son: (y.sag - y.hx) * a, tx: tur, ty: r * 0.42))
                    .position(x: (y.sol - sol) * a, y: h / 2)
            }.transition(gel) }
        }
    }
    /// the old words leave at once, the new ones come after them: two lines never lie on each other
    var gel: AnyTransition { .asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.25).delay(0.12)), removal: .identity) }
}
/// the soft dark ground under white words: just as long as they are
private struct RayGol: ViewModifier { func body(content: Content) -> some View { content.background { RoundedRectangle(cornerRadius: 11).fill(Color(red: 0.03, green: 0.01, blue: 0.08).opacity(0.72)).padding(.horizontal, -5).padding(.vertical, 1).blur(radius: 5) } } }
/// a dark edge round words that lie on the lit lanes
private extension View { func hale() -> some View { modifier(Hale()) } }
private struct Hale: ViewModifier {
    @Environment(\.widgetRenderingMode) var mod
    func body(content: Content) -> some View { let c = Color(red: 0.02, green: 0.01, blue: 0.08); if mod == .fullColor { content.shadow(color: c.opacity(0.95), radius: 0.8, y: 0.5).shadow(color: c.opacity(0.8), radius: 2.5) } else { content } }
}

/// the rails stand to the very edge of the widget; the old look keeps its margins, the lock screen its own faces
struct IslerIci: View {
    let k: IslerEntry
    @Environment(\.widgetFamily) var family
    var body: some View {
        if k.ray && [.systemSmall, .systemMedium, .systemLarge].contains(family) { RaylarFace(k: k).widgetURL(yol("/tasks")).containerBackground(for: .widget) { KupArka() } }
        else { IslerFace(k: k).zemin(k.e) { Zeminim(e: k.e) } }
    }
}
