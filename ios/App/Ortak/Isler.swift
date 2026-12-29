// The short list of tasks outside the journal: the widgets, the lock screen and the small writing box all work on this one store (compiled into the app AND the widget).
// The journal hands over its open tasks ("gun"). What she ticks or writes out here is kept at once as a small file each (never lost, never written over by the other
// process), shown at once, and sent when the key of the last visit is still good (about an hour). Otherwise the journal sends it the next time it is open (phoneWidget.tsx).
import ActivityKit
import AppIntents
import Foundation
import Security
import WidgetKit

/// when a task is due: the day, and for one with an hour its start and end (ISO)
struct Vakit: Codable, Hashable { var gun: String? = nil, bas: String? = nil, son: String? = nil }
/// y = when it was written (the newest stands at the top); b = when it was ticked, deleted or moved out here; n = which of the three ("bitti", "sil", "yarin")
struct Gorev: Codable, Hashable { let id: String, t: String, c: [String]; var b: Date? = nil, n: String? = nil, v: Vakit? = nil, y: Double? = nil }
/// one step: v = the new day, e = the one before (to take it back)
struct Islem: Codable { let id: String, tur: String, gorev: String, uid: String, an: Double; var ad: String? = nil, v: Vakit? = nil, e: Vakit? = nil, gitti = false }

enum IsDepo {
    static let kume = "group.app.surreal.journal"
    static var d: UserDefaults? { UserDefaults(suiteName: kume) }
    /// a deleted or moved task can be taken back this long, then it leaves
    static let kal: TimeInterval = 16
    /// a ticked one stays crossed out in its place for a whole day (owner, 27 Dec 2026)
    static let gunBoyu: TimeInterval = 86400
    static func dursun(_ g: Gorev, _ an: Date) -> Bool { g.b.map { an.timeIntervalSince($0) < (g.n == "bitti" ? gunBoyu : kal) } ?? true }
    /// faces without arrows (small widget, lock screen): what is still to do comes first there, or the finished ones would hide it all day
    static func once(_ l: [Gorev], _ an: Date) -> [Gorev] { let alt = { (g: Gorev) in g.n == "bitti" && an.timeIntervalSince(g.b ?? an) >= kal }; return l.filter { !alt($0) } + l.filter(alt) }
    /// when the next deleted or moved one leaves
    static func ayrilis(_ l: [Gorev]) -> Date? { l.filter { $0.n != "bitti" }.compactMap(\.b).max()?.addingTimeInterval(kal + 0.3) }

    // ── what the journal wrote ──
    private struct Satir: Decodable { let id: String?, t: String, c: [String], v: Vakit?, y: Double?, b: Double? }
    private struct Gun: Decodable { let lang: String, tasks: [Satir]?, bitti: [Satir]? }
    /// what the journal wrote. Right after an update iOS can answer "nothing" for a moment: then the file itself is read
    static func veri() -> Data? {
        if let v = d?.data(forKey: "gun") { return v }
        guard let u = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: kume)?.appendingPathComponent("Library/Preferences/\(kume).plist"), let f = try? Data(contentsOf: u) else { return nil }
        return (try? PropertyListSerialization.propertyList(from: f, format: nil) as? [String: Any])?["gun"] as? Data
    }
    private static func gun() -> Gun? { veri().flatMap { try? JSONDecoder().decode(Gun.self, from: $0) } }
    /// the journal has handed over its tasks in the form the buttons need (an older journal wrote them without ids: then the list must not say "all done")
    static var hazir: Bool { gun().map { g in (g.tasks ?? []).allSatisfy { $0.id != nil } } ?? false }
    static var tr: Bool { gun().map { $0.lang == "tr" } ?? (Locale.preferredLanguages.first?.hasPrefix("tr") ?? false) }
    static var bugun: String { let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "Europe/Istanbul"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: .now) }

    // ── what happened out here: one file for each step ──
    static let klasor: URL? = {
        guard let u = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: kume)?.appendingPathComponent("kuyruk") else { return nil }
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); return u
    }()
    private static func dosya(_ id: String) -> URL? { klasor?.appendingPathComponent(id + ".json") }
    static func islemler() -> [Islem] {
        guard let k = klasor, let l = try? FileManager.default.contentsOfDirectory(at: k, includingPropertiesForKeys: nil) else { return [] }
        return l.compactMap { (try? Data(contentsOf: $0)).flatMap { try? JSONDecoder().decode(Islem.self, from: $0) } }.sorted { $0.an < $1.an }
    }
    static func yaz(_ i: Islem) { if let u = dosya(i.id), let v = try? JSONEncoder().encode(i) { try? v.write(to: u, options: .atomic) } }
    static func sil(_ ids: [String]) { ids.forEach { if let u = dosya($0) { try? FileManager.default.removeItem(at: u) } } }
    static func ekle(_ tur: String, _ gorev: String, ad: String? = nil, v: Vakit? = nil, e: Vakit? = nil) {
        yaz(Islem(id: UUID().uuidString.lowercased(), tur: tur, gorev: gorev, uid: Anahtar.al()?.uid ?? "", an: Date.now.timeIntervalSince1970, ad: ad, v: v, e: e))
    }
    /// each step and the one that takes it back
    static let ters = ["bitti": "geri", "geri": "bitti", "sil": "silgeri", "silgeri": "sil", "yarin": "yaringeri", "yaringeri": "yarin"]
    static func tersi(_ o: Islem) { if let t = ters[o.tur] { ekle(t, o.gorev, v: o.e, e: o.v) } }

    // ── the list as it is now ──
    static func hepsi() -> [Gorev] {
        let j = gun(); var l = ((j?.tasks ?? []) + (j?.bitti ?? [])).compactMap { s in s.id.map { Gorev(id: $0, t: s.t, c: s.c, b: s.b.map { Date(timeIntervalSince1970: $0) }, n: s.b == nil ? nil : "bitti", v: s.v, y: s.y) } }
        for o in islemler() {
            if o.tur == "yeni", let ad = o.ad { if (o.v?.gun ?? "") <= bugun, !l.contains(where: { $0.id == o.gorev }) { l.insert(Gorev(id: o.gorev, t: ad, c: l.first?.c ?? ["#ff6a58", "#d8102c", "#7aa8ff"], v: o.v, y: o.an), at: 0) } }
            else if let n = l.firstIndex(where: { $0.id == o.gorev }) {
                let g = ["bitti", "sil", "yarin"].contains(o.tur) && !(o.tur == "yarin" && (o.v?.gun ?? "") <= bugun) // moved to tomorrow, and tomorrow is here
                l[n].b = g ? Date(timeIntervalSince1970: o.an) : nil; l[n].n = g ? o.tur : nil; if o.v != nil { l[n].v = o.v }
            }
        }
        return l.enumerated().sorted { ($0.element.y ?? 0, -$0.offset) > ($1.element.y ?? 0, -$1.offset) }.map(\.element)
    }
    static func liste(_ an: Date = .now) -> [Gorev] { hepsi().filter { dursun($0, an) } }
    /// a widget cannot be scrolled with the finger (iOS): two small arrows show the next rows. The place is forgotten after a quarter of an hour, then the list begins at its top again
    static func sayfa(_ n: Int, _ boy: Int) -> Int { guard let z = d?.object(forKey: "is-sayfa-an") as? Date, Date.now.timeIntervalSince(z) < 900 else { return 0 }; return max(0, min(d?.integer(forKey: "is-sayfa") ?? 0, n - boy)) }
    static func sayfala(_ k: Int) { d?.set(max(0, k), forKey: "is-sayfa"); d?.set(Date.now, forKey: "is-sayfa-an"); dokundu() }
    /// she has just touched something: the widget draws a short timeline, quickly
    static func dokundu() { d?.set(Date.now, forKey: "is-dokunus") }
    static var taze: Bool { (d?.object(forKey: "is-dokunus") as? Date).map { Date.now.timeIntervalSince($0) < 8 } ?? false }
    static func isaretle(_ id: String) {
        dokundu()
        guard let g = hepsi().first(where: { $0.id == id }) else { return }
        // touched again while it is still there: whatever happened to it is taken back
        if g.b != nil { if let o = islemler().last(where: { $0.gorev == id && $0.tur != "yeni" }) { if o.gitti { tersi(o) } else { sil([o.id]) } } else { ekle("geri", id) } } else { ekle("bitti", id) }
    }
    /// "sil" (to the journal's Trash) or "yarin" (tomorrow, at the same hour)
    static func kaldir(_ id: String, _ tur: String) {
        dokundu()
        guard let g = hepsi().first(where: { $0.id == id }), g.b == nil else { return }
        guard tur == "yarin" else { return ekle("sil", id) }
        let y = gunSonra(1); ekle("yarin", id, v: Vakit(gun: y, bas: tasi(g.v?.bas, y), son: tasi(g.v?.son, y)), e: g.v ?? Vakit(gun: bugun))
    }
    private static var takvim: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Istanbul")!; return c }
    private static func bicim(_ f: String) -> DateFormatter { let d = DateFormatter(); d.calendar = takvim; d.locale = Locale(identifier: "en_US_POSIX"); d.timeZone = takvim.timeZone; d.dateFormat = f; return d }
    static func gunSonra(_ n: Int) -> String { bicim("yyyy-MM-dd").string(from: takvim.date(byAdding: .day, value: n, to: .now)!) }
    private static func iso(_ gun: String, _ saat: String) -> String? { bicim("yyyy-MM-dd HH:mm").date(from: gun + " " + saat).map { ISO8601DateFormatter().string(from: $0) } }
    /// the same hour on another day
    private static func tasi(_ i: String?, _ gun: String) -> String? {
        guard let i else { return nil }; let f = ISO8601DateFormatter(); var d = f.date(from: i); if d == nil { f.formatOptions.insert(.withFractionalSeconds); d = f.date(from: i) }
        return d.flatMap { iso(gun, bicim("HH:mm").string(from: $0)) }
    }
    /// "tomorrow 15:00 call mum": day and hour at the beginning or the end of the line. Same rule as src/lib/whenText.ts: only clear words count ("Pazar alışverişi" stays a title)
    static func ayir(_ s: String) -> (ad: String, v: Vakit, soz: String?) {
        let w = s.split(whereSeparator: \.isWhitespace).map(String.init), tr = IsDepo.tr, bos = (w.joined(separator: " "), Vakit(gun: bugun), String?.none)
        let gunler = [["pazartesi", "monday"], ["salı", "tuesday"], ["çarşamba", "wednesday"], ["perşembe", "thursday"], ["cuma", "friday"], ["cumartesi", "saturday"], ["sunday"]], buHafta = (takvim.component(.weekday, from: .now) + 5) % 7
        func oku(_ l: ArraySlice<String>) -> (Int, String?)? {
            var gun: Int?, saat: String?, onceki = ""
            for h in l.map({ $0.lowercased(with: Locale(identifier: "tr")) }) {
                if ["bugün", "bugun", "today"].contains(h), gun == nil { gun = 0 } else if ["yarın", "yarin", "tomorrow"].contains(h), gun == nil { gun = 1 } else if h == "öbürgün", gun == nil { gun = 2 }
                else if gun == nil, let k = gunler.firstIndex(where: { $0.contains(h) }) { let f = (k - buHafta + 7) % 7; gun = f == 0 ? 7 : f }
                else if ["saat", "at"].contains(h) {}
                else if saat == nil, case let m = h.split(separator: ":", omittingEmptySubsequences: false), m.count == 2, m[1].count == 2, let a = Int(m[0]), let b = Int(m[1]), (0..<24).contains(a), b >= 0, b < 60 { saat = String(format: "%02d:%02d", a, b) }
                else if saat == nil, ["saat", "at"].contains(onceki), let a = Int(h), a < 24 { saat = String(format: "%02d:00", a) }
                else { return nil }
                onceki = h
            }
            return ["saat", "at"].contains(onceki) || (gun == nil && saat == nil) ? nil : (gun ?? 0, saat)
        }
        for n in stride(from: min(4, w.count - 1), to: 0, by: -1) { for bas in [true, false] {
            guard let (g, h) = oku(bas ? w.prefix(n) : w.suffix(n)) else { continue }
            let gun = gunSonra(g), b = h.flatMap { iso(gun, $0) }, son = b.flatMap { ISO8601DateFormatter().date(from: $0) }.map { ISO8601DateFormatter().string(from: $0.addingTimeInterval(3600)) }
            let f = bicim("EEEE"); f.locale = Locale(identifier: tr ? "tr" : "en"); let ad = g == 0 ? (tr ? "Bugün" : "Today") : g == 1 ? (tr ? "Yarın" : "Tomorrow") : f.string(from: takvim.date(byAdding: .day, value: g, to: .now)!)
            return ((bas ? w.dropFirst(n) : w.dropLast(n)).joined(separator: " "), Vakit(gun: gun, bas: b, son: son), [ad, h].compactMap { $0 }.joined(separator: " "))
        } }
        return bos
    }
    static func yeni(_ s: String) { let y = ayir(s); if !y.ad.isEmpty { ekle("yeni", UUID().uuidString.lowercased(), ad: String(y.ad.prefix(300)), v: y.v); sayfala(0) } }

    // ── to the journal's own database, as she herself ──
    static func gonder() async {
        guard let k = Anahtar.al(), k.son > Date.now.timeIntervalSince1970 + 20 else { return }
        let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = 4; c.timeoutIntervalForResource = 6; let s = URLSession(configuration: c); defer { s.finishTasksAndInvalidate() }
        for o in islemler() where !o.gitti && (o.uid.isEmpty || o.uid == k.uid) {
            let yeni = o.tur == "yeni", v = o.v ?? Vakit(), tarih: [String: Any] = ["due_date": v.gun ?? NSNull() as Any, "starts_at": v.bas ?? NSNull() as Any, "ends_at": v.son ?? NSNull() as Any]
            let yol: String, usul: String, govde: [String: Any]
            switch o.tur {
            case "yeni": (yol, usul, govde) = ("tasks?on_conflict=id", "POST", tarih.merging(["id": o.gorev, "title": o.ad ?? "", "due_date": v.gun ?? bugun]) { $1 })
            case "bitti": (yol, usul, govde) = ("rpc/complete_task", "POST", ["p_id": o.gorev])
            case "geri": (yol, usul, govde) = ("rpc/uncomplete_task", "POST", ["p_id": o.gorev])
            case "yarin": (yol, usul, govde) = ("rpc/postpone_task", "POST", ["p_id": o.gorev, "p_due": tarih["due_date"]!, "p_starts": tarih["starts_at"]!, "p_ends": tarih["ends_at"]!])
            case "yaringeri": (yol, usul, govde) = ("tasks?id=eq." + o.gorev, "PATCH", tarih)
            case "sil", "silgeri": (yol, usul, govde) = ("tasks?id=eq." + o.gorev, "PATCH", ["deleted_at": o.tur == "sil" ? ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: o.an)) : NSNull() as Any])
            default: continue
            }
            guard let u = URL(string: k.url + "/rest/v1/" + yol) else { return }
            var r = URLRequest(url: u); r.httpMethod = usul
            r.setValue(k.anon, forHTTPHeaderField: "apikey"); r.setValue("Bearer " + k.jeton, forHTTPHeaderField: "Authorization"); r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            if yeni { r.setValue("resolution=ignore-duplicates,return=minimal", forHTTPHeaderField: "Prefer") }
            r.httpBody = try? JSONSerialization.data(withJSONObject: govde)
            guard let (_, y) = try? await s.data(for: r), let h = y as? HTTPURLResponse, (200..<300).contains(h.statusCode) else { return } // in order: the next ones wait for this one
            if let u = dosya(o.id), FileManager.default.fileExists(atPath: u.path) { var g = o; g.gitti = true; yaz(g) }
            else if !yeni, !Task.isCancelled, !kapali { tersi(o) } // she took it back while it was on its way
        }
    }
    // ── what was ticked, written or moved elsewhere (Mac tool, journal on another device): read from the journal's own database, as she herself ──
    private struct Kayit: Decodable { let id: String, title: String, status: String, due_date: String?, starts_at: String?, ends_at: String?, created_at: String, completed_at: String? }
    private static func an(_ s: String?) -> Double? {
        guard let s else { return nil }; let f = ISO8601DateFormatter(); if let d = f.date(from: s) { return d.timeIntervalSince1970 }
        // the database writes six digits of a second, which iOS cannot read
        return f.date(from: s.replacingOccurrences(of: "\\.\\d+", with: "", options: .regularExpression)).map(\.timeIntervalSince1970)
    }
    /// sends what waits here, then takes over the list as it is now. Without a good key, or without a net, the list stays as it was
    @MainActor private static var akis: (Date, Task<Void, Never>)?
    @MainActor static func esle() async { // several widgets are drawn at once: they wait for the same reading
        if let a = akis, Date.now.timeIntervalSince(a.0) < 5 { return await a.1.value }
        let t = Task.detached { await oku() }; akis = (.now, t); await t.value
    }
    private static func oku() async {
        await gonder(); let bas = Date.now.timeIntervalSince1970
        guard let k = Anahtar.al(), k.son > bas + 10, let v = d?.data(forKey: "gun"), let eski = try? JSONSerialization.jsonObject(with: v) as? [String: Any],
              var u = URLComponents(string: k.url + "/rest/v1/tasks") else { return }
        let dun = ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: bas - gunBoyu))
        u.queryItems = [.init(name: "select", value: "id,title,status,due_date,starts_at,ends_at,created_at,completed_at"), .init(name: "deleted_at", value: "is.null"), .init(name: "parent_task_id", value: "is.null"),
                        .init(name: "or", value: "(and(status.in.(todo,doing,postponed),or(due_date.is.null,due_date.lte.\(bugun))),and(status.eq.done,completed_at.gt.\"\(dun)\"))"), .init(name: "order", value: "created_at.desc"), .init(name: "limit", value: "100")]
        guard let a = u.url else { return }
        var r = URLRequest(url: a, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 4); r.setValue(k.anon, forHTTPHeaderField: "apikey"); r.setValue("Bearer " + k.jeton, forHTTPHeaderField: "Authorization")
        guard let (c, y) = try? await URLSession.shared.data(for: r), (y as? HTTPURLResponse)?.statusCode == 200, let l = try? JSONDecoder().decode([Kayit].self, from: c) else { return }
        // the journal has written a newer list, or she has signed out, while this one was on its way
        guard d?.data(forKey: "gun") == v, Anahtar.al()?.uid == k.uid else { return }
        var renk: [String: Any] = [:]; for x in ["tasks", "bitti"].flatMap({ eski[$0] as? [[String: Any]] ?? [] }) { if let i = x["id"] as? String { renk[i] = x["c"] } }
        let satir = { (g: Kayit) -> [String: Any] in
            var s: [String: Any] = ["id": g.id, "t": g.title, "a": 0, "c": renk[g.id] ?? ["#ff6a58", "#d8102c", "#7aa8ff"], "y": an(g.created_at) ?? 0, "v": ["gun": g.due_date, "bas": g.starts_at, "son": g.ends_at].compactMapValues { $0 }]
            if g.status == "done" { s["b"] = an(g.completed_at) ?? bas }; return s
        }
        var yeni = eski; yeni["tasks"] = l.filter { $0.status != "done" }.map(satir); yeni["bitti"] = l.filter { $0.status == "done" }.map(satir)
        // steps that arrived before this reading are in it now; younger ones stay a moment for "Undo"
        let gelen = islemler().filter { $0.gitti && $0.an < bas - kal - 4 }.map(\.id)
        guard let j = try? JSONSerialization.data(withJSONObject: yeni) else { return }; d?.set(j, forKey: "gun"); sil(gelen)
    }
    /// signed out: nothing may be written any more
    static var kapali: Bool { Anahtar.al() == nil }
    static func temizle() { sil(islemler().map(\.id)); Anahtar.sil(); d?.removeObject(forKey: "is-kilit") }
}

/// The key of the last visit, in the phone's keychain (shared by the app and its widgets, never backed up). Only the short-lived one: the long one stays with the journal.
struct Anahtar: Codable {
    let url: String, anon: String, jeton: String, uid: String, son: Double
    private static var soru: [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "su-anahtar", kSecAttrAccount: "su", kSecAttrAccessGroup: IsDepo.kume] }
    static func al() -> Anahtar? { var o: CFTypeRef?; var q = soru; q[kSecReturnData] = true; guard SecItemCopyMatching(q as CFDictionary, &o) == errSecSuccess, let v = o as? Data else { return nil }; return try? JSONDecoder().decode(Anahtar.self, from: v) }
    static func sil() { SecItemDelete(soru as CFDictionary) }
    func koy() { Anahtar.sil(); guard let v = try? JSONEncoder().encode(self) else { return }; var q = Anahtar.soru; q[kSecValueData] = v; q[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly; SecItemAdd(q as CFDictionary, nil) }
}

/// The large card on the lock screen (a Live Activity). iOS takes it away after eight hours; the lock screen widget stays for good.
struct KilitNitelik: ActivityAttributes {
    struct ContentState: Codable, Hashable { let isler: [Gorev], tr: Bool, kalan: Int; var bas = 0, hepsi = 0 }
    let bas: Date
}
@available(iOS 17.0, *) enum Kilit {
    static var acik: [Activity<KilitNitelik>] { Activity<KilitNitelik>.activities.filter { $0.activityState == .active || $0.activityState == .stale } }
    static var istendi: Date? { get { IsDepo.d?.object(forKey: "is-kilit") as? Date } set { IsDepo.d?.set(newValue, forKey: "is-kilit") } }
    static func icerik() -> ActivityContent<KilitNitelik.ContentState> {
        let l = IsDepo.liste(), son = IsDepo.ayrilis(l), k = IsDepo.sayfa(l.count, 3)
        // at its "stale" moment iOS draws the card again: the crossed out ones leave then
        return ActivityContent(state: .init(isler: l.dropFirst(k).prefix(5).map { Gorev(id: $0.id, t: String($0.t.prefix(70)), c: Array($0.c.prefix(2)), b: $0.b, n: $0.n) }, tr: IsDepo.tr, kalan: l.filter { $0.b == nil }.count, bas: k, hepsi: l.count), staleDate: son)
    }
    static func ac() { guard acik.isEmpty, ActivityAuthorizationInfo().areActivitiesEnabled else { return }; if (try? Activity.request(attributes: KilitNitelik(bas: .now), content: icerik())) != nil { istendi = .now } }
    static func kapat() async { istendi = nil; for a in Activity<KilitNitelik>.activities { await a.end(nil, dismissalPolicy: .immediate) } }
    static func tazele() async { let i = icerik(); for a in acik { await a.update(i) } }
    /// iOS does not always draw the card again at its "stale" moment (seen 27 Dec 2026), so the app, awake for the tick anyway, takes the crossed out ones away itself
    static func sonraTazele() {
        ProcessInfo.processInfo.performExpiringActivity(withReason: "isler") { bitti in
            if bitti { return }; Thread.sleep(forTimeInterval: IsDepo.kal + 0.4)
            let s = DispatchSemaphore(value: 0); Task.detached { await tazele(); s.signal() }; _ = s.wait(timeout: .now() + 5)
        }
    }
    /// the journal is open: the card gets the new list; one that iOS took away after its eight hours comes back, one that she swiped away does not
    static func surdur() async { guard let s = istendi else { return }; if !acik.isEmpty { await tazele() } else if Date.now.timeIntervalSince(s) > 7.5 * 3600 { ac() } else { istendi = nil } }
}

func isleriCiz() { WidgetCenter.shared.reloadTimelines(ofKind: "isler"); WidgetCenter.shared.reloadTimelines(ofKind: "gun") }
/// a tick in a widget
@available(iOS 17.0, *) struct IsaretIntent: AppIntent {
    static let title: LocalizedStringResource = "İşaretle · Tick"; static let isDiscoverable = false; static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
    @Parameter(title: "id") var id: String
    init() {}; init(_ id: String) { self.id = id }
    /// done at once: iOS draws the list when this ends, so it does not wait for the net (what could not be sent stays in the queue)
    func perform() async throws -> some IntentResult { IsDepo.isaretle(id); isleriCiz(); Task.detached { await IsDepo.gonder() }; return .result() }
}
/// the same tick while the card lies on the lock screen: it runs in the app, which alone may change the card
@available(iOS 17.0, *) struct KilitIsaretIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "İşaretle · Tick"; static let isDiscoverable = false; static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
    @Parameter(title: "id") var id: String
    init() {}; init(_ id: String) { self.id = id }
    func perform() async throws -> some IntentResult { IsDepo.isaretle(id); await Kilit.tazele(); Kilit.sonraTazele(); isleriCiz(); await IsDepo.gonder(); return .result() }
}
/// the two small buttons at the end of a row: tomorrow, delete
@available(iOS 17.0, *) struct KaldirIntent: AppIntent {
    static let title: LocalizedStringResource = "Kaldır · Remove"; static let isDiscoverable = false; static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
    @Parameter(title: "id") var id: String; @Parameter(title: "tur") var tur: String
    init() {}; init(_ id: String, _ tur: String) { self.id = id; self.tur = tur }
    func perform() async throws -> some IntentResult { IsDepo.kaldir(id, tur); isleriCiz(); await IsDepo.gonder(); return .result() }
}
@available(iOS 17.0, *) struct KilitKaldirIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Kaldır · Remove"; static let isDiscoverable = false; static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
    @Parameter(title: "id") var id: String; @Parameter(title: "tur") var tur: String
    init() {}; init(_ id: String, _ tur: String) { self.id = id; self.tur = tur }
    func perform() async throws -> some IntentResult { IsDepo.kaldir(id, tur); await Kilit.tazele(); Kilit.sonraTazele(); isleriCiz(); await IsDepo.gonder(); return .result() }
}
/// the arrows: k = the first row to be shown
@available(iOS 17.0, *) struct SayfaIntent: AppIntent {
    static let title: LocalizedStringResource = "Kaydır · Scroll"; static let isDiscoverable = false; static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
    @Parameter(title: "k") var k: Int
    init() {}; init(_ k: Int) { self.k = k }
    func perform() async throws -> some IntentResult { IsDepo.sayfala(k); return .result() }
}
@available(iOS 17.0, *) struct KilitSayfaIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Kaydır · Scroll"; static let isDiscoverable = false; static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed
    @Parameter(title: "k") var k: Int
    init() {}; init(_ k: Int) { self.k = k }
    func perform() async throws -> some IntentResult { IsDepo.sayfala(k); await Kilit.tazele(); WidgetCenter.shared.reloadTimelines(ofKind: "isler"); return .result() }
}
/// lays the card on the lock screen, or takes it away
@available(iOS 17.0, *) struct KilitIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Kilit ekranında göster · Show on the Lock Screen"; static let isDiscoverable = false
    init() {}
    func perform() async throws -> some IntentResult { if Kilit.acik.isEmpty { Kilit.ac() } else { await Kilit.kapat() }; isleriCiz(); return .result() }
}
/// "+": the app comes forward with nothing but the small writing box (App/IsYaz.swift)
@available(iOS 17.0, *) struct YazIntent: AppIntent {
    static let title: LocalizedStringResource = "İş yaz · Write a task"; static let isDiscoverable = false; static let openAppWhenRun = true
    init() {}
    @MainActor func perform() async throws -> some IntentResult { YazIntent.istendi = true; NotificationCenter.default.post(name: YazIntent.haber, object: nil); return .result() }
    static let haber = Notification.Name("su-is-yaz"); @MainActor static var istendi = false
}
