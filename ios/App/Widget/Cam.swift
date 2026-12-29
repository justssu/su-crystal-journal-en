// Real chrome and real clear glass for the widgets, worked out point by point (iOS allows no GPU painting in a widget):
// a polished tube that mirrors a photo studio, and a thick pane that bends the owner's own wallpaper lying behind it.
// The same light as the journal's painter (src/su19/glsl.ts). Always built with -O, also in Debug builds.
import CoreGraphics
import Foundation

typealias V3 = SIMD3<Float>
typealias V2 = SIMD2<Float>
@inline(__always) private func mix(_ a: V3, _ b: V3, _ t: Float) -> V3 { a + (b - a) * t }
@inline(__always) private func mix(_ a: Float, _ b: Float, _ t: Float) -> Float { a + (b - a) * t }
@inline(__always) private func kis(_ x: Float) -> Float { min(max(x, 0), 1) }
@inline(__always) private func ss(_ a: Float, _ b: Float, _ x: Float) -> Float { let t = kis((x - a) / (b - a)); return t * t * (3 - 2 * t) }
@inline(__always) private func dot(_ a: V3, _ b: V3) -> Float { (a * b).sum() }
@inline(__always) private func dot(_ a: V2, _ b: V2) -> Float { (a * b).sum() }
@inline(__always) private func len(_ a: V2) -> Float { dot(a, a).squareRoot() }
@inline(__always) private func gri(_ c: V3) -> Float { dot(c, V3(0.3, 0.59, 0.11)) }
@inline(__always) private func h2(_ x: Int32, _ y: Int32) -> Float { var n = UInt32(bitPattern: x &* 374761393 &+ y &* 668265263); n = (n ^ (n >> 13)) &* 1274126177; return Float((n ^ (n >> 16)) & 0xffff) / 65535 }
@inline(__always) private func n2(_ x: Float, _ y: Float) -> Float {
    let fx = x.rounded(.down), fy = y.rounded(.down), i = Int32(fx), j = Int32(fy); var u = x - fx, v = y - fy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    return mix(mix(h2(i, j), h2(i &+ 1, j), u), mix(h2(i, j &+ 1), h2(i &+ 1, j &+ 1), u), v)
}
private func fbm(_ x: Float, _ y: Float) -> Float { n2(x, y) * 0.55 + n2(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + n2(x * 4.3 + 1, y * 4.3 + 9) * 0.15 }

/// a picture ready to be looked at through glass
final class Resim {
    let w: Int, h: Int; private var px: [UInt8]; private(set) var kaba = [V3](repeating: .zero, count: 24 * 24)
    init?(_ im: CGImage, en: Int = 760) {
        let k = min(1, Double(en) / Double(max(im.width, im.height))); w = max(2, Int(Double(im.width) * k)); h = max(2, Int(Double(im.height) * k)); px = [UInt8](repeating: 0, count: w * h * 4)
        guard let c = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
        c.interpolationQuality = .high; c.draw(im, in: CGRect(x: 0, y: 0, width: w, height: h))
        // the same picture in 24 × 24 soft patches: what lies calm behind the words
        for b in 0..<24 { for a in 0..<24 { var t = V3.zero, n: Float = 0; for y in stride(from: b * h / 24, to: max((b + 1) * h / 24, b * h / 24 + 1), by: 3) { for x in stride(from: a * w / 24, to: max((a + 1) * w / 24, a * w / 24 + 1), by: 3) { let o = (min(y, h - 1) * w + min(x, w - 1)) * 4; t += V3(Float(px[o]), Float(px[o + 1]), Float(px[o + 2])); n += 1 } }; kaba[b * 24 + a] = t / (n * 255) } }
    }
    /// 0…1 across the picture; beyond the edge it is mirrored
    @inline(__always) func at(_ u: Float, _ v: Float, _ p: UnsafePointer<UInt8>) -> V3 {
        func m(_ t: Float) -> Float { let a = abs(t).truncatingRemainder(dividingBy: 2); return a > 1 ? 2 - a : a }
        let x = m(u) * Float(w - 1), y = m(v) * Float(h - 1), i = min(Int(x), w - 2), j = min(Int(y), h - 2), fx = x - Float(i), fy = y - Float(j)
        @inline(__always) func c(_ a: Int, _ b: Int) -> V3 { let o = (b * w + a) * 4; return V3(Float(p[o]), Float(p[o + 1]), Float(p[o + 2])) }
        return mix(mix(c(i, j), c(i + 1, j), fx), mix(c(i, j + 1), c(i + 1, j + 1), fx), fy) / 255
    }
    @inline(__always) func sakin(_ u: Float, _ v: Float, _ p: UnsafePointer<V3>) -> V3 {
        func m(_ t: Float) -> Float { let a = abs(t).truncatingRemainder(dividingBy: 2); return a > 1 ? 2 - a : a }
        let x = m(u) * 23, y = m(v) * 23, i = min(Int(x), 22), j = min(Int(y), 22), fx = ss(0, 1, x - Float(i)), fy = ss(0, 1, y - Float(j)); return mix(mix(p[j * 24 + i], p[j * 24 + i + 1], fx), mix(p[j * 24 + 24 + i], p[j * 24 + 25 + i], fx), fy)
    }
    func oku<T>(_ f: (UnsafePointer<UInt8>) -> T) -> T { px.withUnsafeBufferPointer { f($0.baseAddress!) } }
}

/// a photo studio in black and white: floor, dark horizon, two soft boxes; what polished metal shows
@inline(__always) private func studyo(_ r: V3) -> Float {
    let u = -r.y, x = r.x; var c = mix(0.60, 0.95, ss(-0.25, 0.35, u))
    func can(_ m: Float, _ s: Float) -> Float { let q = (u - m) / s; return exp(-q * q) }
    c = mix(c, 0.10, can(-0.25 - 0.10 * x, 0.15) * 0.92); c = mix(c, 0.30, can(0.88, 0.14) * 0.6)
    let b1 = ss(0.14, 0.24, u + 0.12 * x) * ss(0.76, 0.64, u + 0.12 * x), b2 = ss(-0.78, -0.68, u) * ss(-0.40, -0.50, u)
    return mix(mix(c, 1.28, b1 * 0.95), 1.10, b2 * 0.75)
}
private let isikYonu: V3 = { let v = V3(-0.40, -0.62, 0.70); return v / dot(v, v).squareRoot() }()
/// polished chrome: the studio in it, and the palette lying in its reflections; the hottest light stays white
@inline(__always) private func krom(_ n: V3, _ renk: V3, _ dal: Float) -> V3 {
    let r = V3(2 * n.z * n.x, 2 * n.z * n.y, 2 * n.z * n.z - 1)
    // metal never lies still: the mirrored room is a little warped along the tube
    var q = r; q.y = r.y * 0.86 + r.x * 0.44 + dal; let s = studyo(q)
    let t = mix(V3(repeating: 1), renk * (0.92 / max(gri(renk), 0.32)), s > 1 ? 0.30 : 0.80)
    var c = s * mix(t, renk, 0.35 * kis(1 - s)); c += V3(repeating: pow(max(dot(n, isikYonu), 0), 70) * 0.9)
    return c
}
@inline(__always) private func palet(_ p: [V3], _ t: Float) -> V3 { let n = Float(p.count), x = (t - t.rounded(.down)) * n, i = Int(x) % p.count; return mix(p[i], p[(i + 1) % p.count], ss(0, 1, x - x.rounded(.down))) }

/// One kind of glass for every widget: a real block of clear glass, followed ray by ray (24 Dec, second glass). A thick slab with fully rounded edges
/// lies on the ground; a dark plate is cast into it. Every ray is bent on its way in, thrown back inside where it meets the wall too flat, dims with
/// the way it goes, and ends on the plate, on the ground or in the room with its two windows. We look at it a little from below, so its foot shows
/// how thick it is. The palette's light sits in the plate's foot and spreads through the glass and out onto the ground at the lower left.
/// Two pictures come out: `taban` = the glass without colour, `isik` = how much coloured light is where (a mask; the palette shines through it).
enum Parca { case pano, cerceve, top, cubuk } // the plate with the ground it stands on · the same with an open core (a room lies behind it) · a ball · a bar (a row of a list): thin edge, the liquid of the plate below shows through it
struct CamYer { static let sol: Float = 3, ust: Float = 2, sag: Float = 3, alt: Float = 5 } // where the glass stands in the widget; the rest is lit ground

func camCiz(_ tur: Parca, w: Float, h: Float, r rr0: Float, k: Float, resim: Resim, dolu: Float = 0, tohum: Float = 0, gece: Bool = false) -> (taban: CGImage, isik: CGImage)? {
    let W = Int((w * k).rounded()), H = Int((h * k).rounded()); guard W > 4, H > 4 else { return nil }
    let bt = UnsafeMutablePointer<UInt8>.allocate(capacity: W * H * 4), bi = UnsafeMutablePointer<UInt8>.allocate(capacity: W * H * 4); defer { bt.deallocate(); bi.deallocate() }
    let siyah = gece || { () -> Bool in let t = resim.kaba.reduce(V3.zero, +) / Float(resim.kaba.count); return (t.x + t.y + t.z) / 3 < 0.09 }()
    let top = tur == .top, cub = tur == .cubuk, tek = top || cub, sol: Float = tek ? 1 : CamYer.sol, ust: Float = tek ? 1 : CamYer.ust, sag: Float = tek ? 1 : CamYer.sag, alt: Float = tek ? 1 : CamYer.alt
    let hx = (w - sol - sag) / 2, hy = (h - ust - alt) / 2, cx = sol + hx, cy = ust + hy, r = min(rr0, min(hx, hy))
    let Rb: Float = top ? min(hx, hy) * 0.40 : cub ? min(4.6, min(hx, hy) * 0.30) : min(11, min(hx, hy) * 0.20), T: Float = Rb * 2.05, Ic: Float = Rb * (top ? 0.80 : 0.92), Cz: Float = Rb * 0.42, Cr: Float = Rb * 0.22 // edge, thickness, how far in and how deep the plate lies
    let EG: Float = top ? 0.10 : 0.26 // how much we look from below
    let ra = Float(resim.w) / Float(resim.h), wa = w / h, kx: Float = ra > wa ? wa / ra : 1, ky: Float = ra > wa ? 1 : ra / wa
    @inline(__always) func kutu(_ x: Float, _ y: Float, _ b: Float) -> (Float, V2) {
        let H1 = hx + b, H2 = hy + b, R = max(r + b, 1), ax = abs(x) - H1 + R, ay = abs(y) - H2 + R, mx = max(ax, 0), my = max(ay, 0), l = (mx * mx + my * my).squareRoot()
        let g = l > 0.001 ? V2(mx / l * (x < 0 ? -1 : 1), my / l * (y < 0 ? -1 : 1)) : ax > ay ? V2(x < 0 ? -1 : 1, 0) : V2(0, y < 0 ? -1 : 1); return (l + min(max(ax, ay), 0) - R, g)
    }
    /// a slab with round edges: distance and direction of its wall
    @inline(__always) func blok(_ p: V3, _ b: Float, _ z0: Float, _ z1: Float, _ e: Float) -> (Float, V3) {
        let (d, g) = kutu(p.x, p.y, b), zm = (z0 + z1) / 2, q = V2(d + e, abs(p.z - zm) - (z1 - z0) / 2 + e), m = V2(max(q.x, 0), max(q.y, 0)), l = len(m), sz: Float = p.z < zm ? -1 : 1
        let n = l > 0.0001 ? V3(g.x * m.x / l, g.y * m.x / l, sz * m.y / l) : q.x > q.y ? V3(g.x, g.y, 0) : V3(0, 0, sz); return (l + min(max(q.x, q.y), 0) - e, n)
    }
    @inline(__always) func dis(_ p: V3) -> (Float, V3) { blok(p, 0, -T, 0, Rb) }
    @inline(__always) func ic(_ p: V3) -> (Float, V3) { blok(p, -Ic, -T + Rb * 0.30, -Cz, Cr) }
    @inline(__always) func ciz(_ x: Float, _ m: Float, _ s: Float) -> Float { let q = (x - m) / s; return exp(-q * q) }
    @inline(__always) func boy(_ v: V3) -> V3 { v / max(dot(v, v), 1e-9).squareRoot() }
    @inline(__always) func fres(_ c: Float) -> Float { 0.04 + 0.96 * pow(1 - kis(c), 5) }
    let goz = boy(V3(0, -EG, -1)), IOR: Float = 1.5
    resim.kaba.withUnsafeBufferPointer { kb in resim.oku { px in
        @inline(__always) func yer(_ x: Float, _ y: Float, _ yumusak: Bool) -> V3 {
            if siyah { return .zero }; let u = 0.5 + ((x + cx) / w - 0.5) * kx, v = 0.5 + ((y + cy) / h - 0.5) * ky; return yumusak ? resim.sakin(u, v, kb.baseAddress!) : resim.at(u, v, px)
        }
        /// the light that falls through the glass onto the ground: long, to the lower left, with the bright strands glass gathers
        @inline(__always) func yansi(_ x: Float, _ y: Float) -> Float {
            let (dg, _) = kutu(x + 9, y - 13, -3), alc = ss(-0.9, 0.9, y / hy), a = (x * 0.8 + y) * 0.055 + tohum * 5, tel = 0.62 + 0.75 * pow(n2(a, 1.5), 2) + 0.35 * n2(a * 3.1, 7)
            let ke = min(min(x + cx, w - cx - x), min(y + cy, h - cy - y)) // it dies away before the widget ends, or its edge would show as a second frame
            return (0.03 + 1.25 * ss(11, -7, dg) * tel * (0.55 + 0.45 * kis(0.5 - x / w))) * alc * ss(0, 3, ke)
        }
        /// the ground as a ray sees it: her wallpaper, darker close to the block, and the coloured light on it
        @inline(__always) func zemin(_ x: Float, _ y: Float, _ yumusak: Bool) -> (V3, Float) {
            let (db, _) = kutu(x + 3, y - 6, -2), golge = 1 - 0.50 * ss(13, -6, db) * ss(0, 9, min(min(x + cx, w - cx - x), min(y + cy, h - cy - y)))
            let M = yansi(x, y); return ((yumusak ? yer(x, y, true) : mix(yer(x, y, false), yer(x, y, true), 0.45)) * golge * (1 - 0.62 * kis(M)), M)
        }
        /// the room above: a window at the upper right, a long lamp at the left, a pale sky, a dark horizon
        @inline(__always) func oda(_ o: V3, _ d: V3) -> Float {
            let gk = 0.10 + 0.40 * ss(-0.1, 0.9, d.z) + 0.95 * ciz(d.z, 0.12, 0.10) * (0.6 - 0.4 * d.y) + 0.85 * ss(-0.45, -0.95, d.z); if d.z < 0.02 { return gk }
            let t = ((top ? 60 : cub ? 48 : 150) - o.z) / d.z, x = (o.x + d.x * t - hx), y = o.y + d.y * t + hy, m: Float = top ? 0.45 : cub ? 0.32 : 1, e = 2 + t * 0.012
            let a = ss(-190 * m, -20 * m, x) * ss(230 * m + e, 230 * m - e, x) * ss(-58 * m + e, -58 * m - e, y) * ss(-520 * m - e, -520 * m + e, y)
            let l = ss(-2 * hx - 330 * m, -2 * hx - 320 * m, x) * ss(-2 * hx - 120 * m, -2 * hx - 130 * m, x) * ss(-60 * m, -40 * m, y) * ss(260 * m, 240 * m, y)
            // two thin tubes of light along the block: they draw the crisp lines on its upper and lower edge
            let b1 = ss(-84 * m - e, -84 * m, y) * ss(-62 * m + e, -62 * m, y), yb = y - 2 * hy, b2 = ss(92 * m - e, 92 * m, yb) * ss(124 * m + e, 124 * m, yb)
            return gk + a * (26 + 18 * kis((x + 95 * m) / (200 * m))) + l * 9 + b1 * 17 + b2 * 16 * (0.45 + 0.55 * ss(1.1, 0.1, abs(o.x + d.x * t) / hx))
        }
        /// the plate: near black; the light at its foot, hottest along the very edge, rises like dusk
        @inline(__always) func levha(_ p: V3, _ n: V3, _ d: V3) -> (V3, Float) {
            let (dc, _) = kutu(p.x, p.y, -Ic), di = -dc, uz = max(hy - Ic - p.y, 0), hh = 2 * hy, ort = p.x / hx, on = kis(n.z), yan = 1 - on
            let dal = 0.80 + 0.40 * n2(p.x * 0.035 + tohum * 7, 3)
            func kose(_ m: Float) -> Float { let q = V2(p.x - m * (hx - Ic - r * 0.10), p.y - (hy - Ic)) / (top ? hx * 0.45 : max(r * 1.25, 24)); return exp(-dot(q, q)) }
            var L = (top ? 0.95 : 0.80) * exp(-uz / (hh * (top ? 0.26 : 0.15))) * dal + 1.3 * exp(-uz / 3.2) + 0.75 * kose(-1) + 0.62 * kose(1) + 0.025
            L += 0.22 * exp(-di / 5) * ss(-0.7, 1, p.y / hy) + dolu * (0.42 + 0.40 * kis(0.5 + 0.5 * p.y / hy))
            // its side, seen through the round edge: glowing at the foot, dark at the top
            let asg = max(n.y, 0); L = mix(L, 0.10 + 1.9 * asg + 0.34 * abs(n.x) * ss(-0.5, 0.9, p.y / hy) + 0.05 * abs(ort), yan)
            let rf = d - n * (2 * dot(d, n)); var c = V3(repeating: oda(p, rf) * fres(-dot(d, n)) * 0.45 + 0.004)
            c += V3(repeating: (0.95 * exp(-uz / 1.5) + 0.30 * exp(-uz / 5)) * on * (0.45 + 0.55 * dal * ss(1.05, 0.2, abs(ort))) + 0.42 * asg * yan) // white where it is hottest
            c += V3(repeating: ciz(on, 0.72, 0.16) * (0.10 + 0.30 * max(-n.y, 0) + 0.22 * max(n.x, 0))) // its rounded brim catches the room
            return (c, top ? L : L * 0.34) // calm like the tools on the Mac (glsl.ts, cLev): the liquid gives the colour, the light only its foot
        }
        /// one ray from the eye: light without colour, coloured light, how much of it stands in the way of what lies behind
        func isin(_ x: Float, _ y: Float) -> (V3, Float, Float) {
            var p = V3(x, y, 0) - goz * 4, d = goz, t: Float = 0, vur = false
            // the way down to the block: nothing but air
            for _ in 0..<40 { let q = p + d * t, s = dis(q).0; if s < 0.02 { vur = true; break }; t += s; if q.z < -T - 1 { break } }
            if !vur { let q = V3(x, y, 0) + goz * ((T + 1) / -goz.z), (c, L) = zemin(q.x, q.y, true); return (c, L, 1) }
            p += d * t; var n = dis(p).1, c = V3.zero, L: Float = 0, a: Float = 1
            let f0 = fres(-dot(d, n)); c += V3(repeating: oda(p, d - n * (2 * dot(d, n))) * f0)
            // into the glass
            func kir(_ d: V3, _ n: V3, _ e: Float) -> V3? { let co = -dot(d, n), k = 1 - e * e * (1 - co * co); return k < 0 ? nil : boy(d * e + n * (e * co - k.squareRoot())) }
            d = kir(d, n, 1 / IOR) ?? d; var g: Float = 1 - f0, yol: Float = 0; p -= n * 0.08
            for sek in 0..<6 {
                var u: Float = 0.05, lev = false
                for _ in 0..<44 { let q = p + d * u, s1 = -dis(q).0, s2 = ic(q).0; if s2 < 0.03 { lev = true; break }; if s1 < 0.02 { break }; u += max(min(s1, s2), 0.03) }
                p += d * u; yol += u; let em = exp(-yol * 0.010)
                if lev {
                    let m = ic(p).1; if tur == .cerceve && m.z > 0.55 { a = sek == 0 ? ss(1.0, 0.55, m.z) * 0.9 : 0.9; L += g * em * 0.12; break }
                    let (c1, l1) = levha(p, m, d); if cub && m.z > 0.55 { a = sek == 0 ? 0.16 : 0.8 }; c += c1 * (g * em); L += l1 * g * em; break
                }
                n = dis(p).1; let co = dot(d, n)
                if let di = kir(d, -n, IOR) {
                    let f = fres(1 - (1 - co) * 1.25); let gg = g * (1 - f) * em
                    if di.z < -0.03 { let s = min((p.z + T + 1.5) / -di.z, 90), q = p + di * s, (c1, l1) = zemin(q.x, q.y, s > 30); c += c1 * gg; L += l1 * gg * 0.9; if siyah { c += V3(repeating: 0.10 * gg * ss(20, 90, s)) } } else { c += V3(repeating: oda(p, di) * gg) }
                    g *= f; if g < 0.03 { break }
                }
                d = d - n * (2 * dot(d, n)); p -= n * 0.08
                if sek == 5 { c += V3(repeating: 0.12 * g); L += 0.2 * g }
            }
            if top { let l = V2(x / hx, y / hy); c += V3(repeating: 0.03 * kis(1 - dot(l, l))) }
            return (c, L, a)
        }
        DispatchQueue.concurrentPerform(iterations: H) { j in for i in 0..<W {
            let x = (Float(i) + 0.5) / k - cx, y = (Float(j) + 0.5) / k - cy, (d, _) = kutu(x, y, 0)
            // fine where the edge bends the light, simple where it lies flat
            let kenar = d > -Ic - Rb * 0.5 && d < T * EG + 2, N = kenar ? (cub ? 6 : 4) : 1; var c = V3.zero, L: Float = 0, a: Float = 0
            for v in 0..<N { for u in 0..<N {
                let (c1, l1, a1) = isin(x + ((Float(u) + 0.5) / Float(N) - 0.5) / k, y + ((Float(v) + 0.5) / Float(N) - 0.5) / k); let m = max(c1.max(), 0.0001), t = m < 0.7 ? m : 1 - 0.3 * exp(-(m - 0.7) / 0.3) // bright light rolls off softly
                c += c1 * (t / m); L += 1 - exp(-l1 * 1.5); a += a1 } }
            let q = 1 / Float(N * N); c *= q; L *= q; a *= q
            if cub { let m = kis(0.5 - d * k), I = kis(L) * m; a = max(a, c.max(), 0) * m; c *= m; let o = (j * W + i) * 4; for q in 0..<3 { bt[o + q] = UInt8(min(kis(c[q]), kis(a)) * 255 + 0.5); bi[o + q] = UInt8(I * 255 + 0.5) }; bt[o + 3] = UInt8(kis(a) * 255 + 0.5); bi[o + 3] = UInt8(I * 255 + 0.5); continue }
            if top { let m = kis(0.5 - d * k); c *= m; L *= m; a = m }
            let o = (j * W + i) * 4, I = UInt8(kis(L) * a * 255 + 0.5); for m in 0..<3 { bt[o + m] = UInt8(min(kis(c[m]), a) * 255 + 0.5); bi[o + m] = I }; bt[o + 3] = UInt8(a * 255 + 0.5); bi[o + 3] = I
        } }
    } }
    let sR = CGColorSpace(name: CGColorSpace.sRGB)!, A = CGImageAlphaInfo.premultipliedLast.rawValue
    guard let u = CGContext(data: bt, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: sR, bitmapInfo: tur == .pano ? CGImageAlphaInfo.noneSkipLast.rawValue : A)?.makeImage(), let v = CGContext(data: bi, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: sR, bitmapInfo: A)?.makeImage() else { return nil }
    return (u, v)
}
private func simd_max(_ a: V3, _ b: V3) -> V3 { a.replacing(with: b, where: a .< b) }

private let bosResim: Resim = { let c = CGContext(data: nil, width: 4, height: 4, bitsPerComponent: 8, bytesPerRow: 16, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!; return Resim(c.makeImage()!)! }()
/// The room her castle window stands in: a real room of polished glass behind a frame of clear glass (camCiz): two walls, ceiling, a floor like water, a back wall with light behind its edge. Followed ray by ray, so the
/// walls run back, the light falls off along them, and floor and walls mirror the window. No pattern on the walls (owner). Silver only: the palette is laid on it in Canli.swift.
/// pen = the window on the widget: middle x, top y, width (its height is 1.5 times that), in points
/// Without a window it is the room of the other widgets: its back wall is dark and calm, words stand there.
func nisCiz(w: Float, h: Float, r: Float, k: Float, pen: V3 = .zero, sato: Resim? = nil) -> CGImage? {
    let W = Int((w * k).rounded()), H = Int((h * k).rounded()); guard W > 4, H > 4 else { return nil }
    let by = UnsafeMutablePointer<UInt8>.allocate(capacity: W * H * 4); defer { by.deallocate() }
    let F: Float = 1, A = w / 2 - F + 1, B = h / 2 - F + 1, R: Float = 3, m = min(w, h), soz = sato == nil, Z = soz ? 88 : m * 0.86, D: Float = soz ? 236 : m * 1.55, goz = V3(0, soz ? -16 : -h * 0.13, -D), zp = m * 0.22
    // the window as it stands in the room
    let bk = (D + zp) / D, pw = max(pen.z * bk, 1), px0 = (pen.x - w / 2) * bk, py0 = goz.y + (pen.y - h / 2 - goz.y) * bk
    var lamba: [V3] = []; for yy in 0..<4 { for xx in [Float(0.30), 0.70] { lamba.append(V3(px0 + (xx - 0.5) * pw, py0 + (0.46 + 0.27 * Float(yy)) * pw, zp)) } }
    @inline(__always) func kesit(_ x: Float, _ y: Float) -> (Float, V2) {
        let ax = abs(x) - A + R, ay = abs(y) - B + R, mx = max(ax, 0), my = max(ay, 0), l = (mx * mx + my * my).squareRoot()
        let g = l > 0.001 ? V2(mx / l * (x < 0 ? -1 : 1), my / l * (y < 0 ? -1 : 1)) : ax > ay ? V2(x < 0 ? -1 : 1, 0) : V2(0, y < 0 ? -1 : 1); return (l + min(max(ax, ay), 0) - R, g)
    }
    /// where a ray meets the room; nil = it leaves through the front
    @inline(__always) func yuru(_ o: V3, _ d: V3) -> (V3, V3)? {
        var t: Float = 0.4; for _ in 0..<40 { let p = o + d * t; if p.z < -0.5 && d.z < 0 { return nil }; let s = min(-kesit(p.x, p.y).0, Z - p.z); if s < 0.06 { break }; t += s }
        let p = o + d * t; if Z - p.z < 0.3 { return (p, V3(0, 0, -1)) }; let g = kesit(p.x, p.y).1; return (p, V3(-g.x, -g.y, 0))
    }
    @inline(__always) func isik(_ p: V3, _ n: V3) -> Float {
        // each side of the room takes the light differently: that, and the dark in its corners, makes it a room
        let kx = A - abs(p.x), ky = B - abs(p.y), kz = Z - p.z, arka = n.z < -0.55, yan = abs(n.x) > 0.6
        let yuz: Float = arka ? 0.95 : yan ? (n.x > 0 ? 1.0 : 0.72) : n.y > 0 ? 0.50 : 0.80
        let kose: Float = 1 - 0.50 * exp(-(yan ? ky : arka ? min(kx, ky) : kx) / (m * 0.055)), derin: Float = arka ? 0 : exp(-kz / (m * 0.17))
        if soz {
            if arka { return 0.46 + 0.12 * (-p.x / w - p.y / h) + 0.85 * exp(-max(min(kx, ky), 0) / 6) }
            return (0.62 + 0.80 * derin) * yuz * kose
        }
        var s: Float = 0; for l in lamba { let v = l - p, q = dot(v, v) + m * m * 0.03; s += max(dot(v, n) / q.squareRoot() + 0.15, 0) / pow(q, 0.62) }
        return (s * pow(m, 1.24) * 0.092 + 0.16 + 0.60 * derin) * yuz * kose * (arka ? 1 : 0.42 + 0.58 * ss(0, Z * 0.7, p.z)) // the light dies away towards the front
    }
    /// the thin line of light let in where the walls meet the back wall
    @inline(__always) func serit(_ p: V3, _ n: V3) -> Float { if n.z < -0.55 { return 0 }; let q = (Z - p.z - 3.2) / 1.7; return 1.5 * exp(-q * q) }
    let oku: Resim = sato ?? bosResim
    oku.oku { px in
        @inline(__always) func pencere(_ o: V3, _ d: V3, _ son: Float) -> V3? {
            guard let sato else { return nil }; if abs(d.z) < 0.0001 { return nil }; let t = (zp - o.z) / d.z; if t < 0.5 || t > son { return nil }
            let u = (o.x + d.x * t - px0) / pw + 0.5, v = (o.y + d.y * t - py0) / pw; if u < 0 || u > 1 || v < 0 || v > 1.5 { return nil }
            let c = sato.at(u, v / 1.5, px), g = gri(c); if g > 0.10 { return c * 1.25 }
            let ax = (u - 0.5) / 0.38, ust: Float = 0.247 + 0.28 * (1 - max(1 - ax * ax, 0).squareRoot()); return abs(ax) < 1 && v > ust && v < 1.42 ? V3(repeating: 1.5) : nil
        }
        DispatchQueue.concurrentPerform(iterations: H) { j in for i in 0..<W {
            // several rays for every dot, or the thin lines of light and the corners of the room fall apart into dots
            var top = V3.zero; let N = 5; for s in 0..<N {
            let x = (Float(i) + (Float(s) + 0.5) / Float(N)) / k - w / 2, y = (Float(j) + (Float(s) * 2 + 0.5).truncatingRemainder(dividingBy: Float(N)) / Float(N)) / k - h / 2; var c = V3(repeating: 0.2)
            let ax = abs(x) - w / 2 + r, ay = abs(y) - h / 2 + r, mx = max(ax, 0), my = max(ay, 0), l = (mx * mx + my * my).squareRoot(), d = l + min(max(ax, ay), 0) - r
            if d < -F + 1 {
                var v = V3(x, y, 0) - goz; v /= dot(v, v).squareRoot()
                if let (p, n0) = yuru(V3(x * 0.999, y * 0.999, 0), v) {
                    // plain walls, polished like water: a slow swell in them
                    let yer = ss(0.6, 0.95, -n0.y), su = (n2(p.x * 0.03 + p.y * 0.03 + 5, p.z * 0.05) - 0.5) * 0.10
                    var n: V3 = n0; if n0.z > -0.5 { n.z += su; n /= dot(n, n).squareRoot() }
                    let L = isik(p, n), ref = v - n * (2 * dot(v, n)), fr = 0.30 + 0.70 * pow(kis(1 + dot(v, n)), 3)
                    var y2 = V3(repeating: studyo(V3(ref.x, ref.y, -ref.z)) * 0.8); let q = yuru(p + n0 * 0.5, ref)
                    var uz: Float = 1e5; if let q { let s = q.0 - p; uz = dot(s, s).squareRoot() }
                    if let g = pencere(p, ref, uz) { y2 = g } else if let q { y2 = V3(repeating: isik(q.0, q.1) * 0.85 + serit(q.0, q.1) * 0.8) }
                    c = V3(repeating: L * mix(0.80, 0.40, yer)) + y2 * fr * mix(0.45, 1.25, yer)
                    c += V3(repeating: serit(p, n0)) + V3(repeating: 0.5 * pow(max(dot(n, V3(-0.36, -0.60, -0.71)), 0), 40))
                    c = V3(repeating: 1) - V3(exp(-c.x * c.x * 1.6), exp(-c.y * c.y * 1.6), exp(-c.z * c.z * 1.6))
                }
            }
            top += c / Float(N) }; let c = top
            let o = (j * W + i) * 4; for q in 0..<3 { by[o + q] = UInt8(kis(c[q]) * 255 + 0.5) }; by[o + 3] = 255
        } }
    }
    return CGContext(data: by, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)?.makeImage()
}
