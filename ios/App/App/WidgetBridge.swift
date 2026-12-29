import Capacitor
import WidgetKit

/// Hands the next days to the home screen widget (called from src/lib/phoneWidget.ts).
@objc(WidgetBridge) class WidgetBridge: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WidgetBridge", jsName = "WidgetBridge"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "art", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "duvar", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "yol", returnType: CAPPluginReturnPromise)] + ["anahtar", "kuyruk", "kuyrukSil"].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    /// a touched widget: surrealjournal://open/tasks → "/tasks", taken once by the page
    static var path: String?; static weak var me: WidgetBridge?
    override func load() { WidgetBridge.me = self; NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in WidgetBridge.yenile(only: true) } }
    /// Seven widgets drawn anew cost the phone about 16 seconds of work (its own report, 24 Dec), so not every time the journal is left:
    /// only when something in them changed, or when their moments are more than twenty minutes old
    static var son: Date { get { UserDefaults.standard.object(forKey: "widget-son") as? Date ?? .distantPast } set { UserDefaults.standard.set(newValue, forKey: "widget-son") } }; static var bekler: DispatchWorkItem?
    static func yenile(only eski: Bool = false) {
        if eski, bekler == nil, Date.now.timeIntervalSince(son) < 1200 { return }
        bekler?.cancel(); let i = DispatchWorkItem { bekler = nil; son = .now; WidgetCenter.shared.reloadAllTimelines() }
        if eski { i.perform() } else { bekler = i; DispatchQueue.main.asyncAfter(deadline: .now() + 2, execute: i) } // several changes in a row: one drawing
    }
    @MainActor static func open(_ u: URL?) { guard let u, u.scheme == "surrealjournal" else { return }; if u.path == "/is-yaz" { if #available(iOS 17.0, *) { YazIntent.istendi = true; NotificationCenter.default.post(name: YazIntent.haber, object: nil) }; return }; path = u.path + (u.query.map { "?" + $0 } ?? ""); me?.notifyListeners("yol", data: [:]) }
    @objc func yol(_ call: CAPPluginCall) { let p = WidgetBridge.path; WidgetBridge.path = nil; call.resolve(p.map { ["yol": $0] } ?? [:]) }
    @objc func set(_ call: CAPPluginCall) {
        let d = UserDefaults(suiteName: "group.app.surreal.journal")
        let ayni = d?.data(forKey: "gun").map { String(decoding: $0, as: UTF8.self) } == call.getString("json")
        if let s = call.getString("json"), !s.isEmpty { d?.set(Data(s.utf8), forKey: "gun") } else { d?.removeObject(forKey: "gun"); d?.removeObject(forKey: "eser"); IsDepo.temizle(); if #available(iOS 17.0, *) { Task { await Kilit.kapat() } } }
        if !ayni, #available(iOS 17.0, *) { Task { await Kilit.surdur() } }
        WidgetBridge.yenile(only: ayni); call.resolve()
    }
    /// the short-lived key, so a tick on the lock screen reaches the journal's database by itself (Ortak/Isler.swift)
    @objc func anahtar(_ call: CAPPluginCall) {
        guard let u = call.getString("url"), let a = call.getString("anon"), let j = call.getString("jeton"), let i = call.getString("uid"), let s = call.getDouble("son") else { return call.reject("no key") }
        Anahtar(url: u, anon: a, jeton: j, uid: i, son: s).koy(); call.resolve()
    }
    /// what she ticked or wrote outside; the journal sends what is still here, then says which ones it has taken over
    @objc func kuyruk(_ call: CAPPluginCall) {
        call.resolve(["isler": IsDepo.islemler().map { ["id": $0.id, "tur": $0.tur, "gorev": $0.gorev, "uid": $0.uid, "ad": $0.ad ?? "", "an": $0.an, "gun": $0.v?.gun ?? "", "bas": $0.v?.bas ?? "", "son": $0.v?.son ?? "", "gitti": $0.gitti] as [String: Any] }])
    }
    @objc func kuyrukSil(_ call: CAPPluginCall) {
        IsDepo.sil((call.getArray("ids") ?? []).compactMap { $0 as? String }); WidgetBridge.yenile(); if #available(iOS 17.0, *) { Task { await Kilit.surdur() } }; call.resolve()
    }
    /// her wallpaper, small, for the glass of the widgets to bend
    @objc func duvar(_ call: CAPPluginCall) {
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.app.surreal.journal"), let b = call.getString("b"), let d = Data(base64Encoded: b), (try? d.write(to: base.appendingPathComponent("duvar.jpg"), options: .atomic)) != nil else { return call.reject("no picture") }
        WidgetBridge.yenile(); call.resolve()
    }
    /// today's artworks as small files, their names in the shared store
    @objc func art(_ call: CAPPluginCall) {
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.app.surreal.journal") else { return call.reject("no group") }
        let dir = base.appendingPathComponent("eser"); try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var names: [String] = []
        for case let o as [String: Any] in call.getArray("items") ?? [] {
            guard let n = o["n"] as? String, let b = o["b"] as? String, let data = Data(base64Encoded: b), (try? data.write(to: dir.appendingPathComponent("\(names.count).jpg"))) != nil else { continue }
            names.append(n)
        }
        UserDefaults(suiteName: "group.app.surreal.journal")?.set(names, forKey: "eser"); WidgetBridge.yenile(); call.resolve()
    }
}
/// Her voice becomes writing, Turkish and English at once: Kulak.swift listens (called from src/su19/dinle.ts).
@objc(Dinle) class Dinle: CAPPlugin, CAPBridgedPlugin {
    let identifier = "Dinle", jsName = "Dinle"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)]
    private lazy var kulak: Kulak = {
        let k = Kulak()
        k.soz = { [weak self] in self?.notifyListeners("soz", data: ["text": $0, "dil": $1]) }; k.ses = { [weak self] in self?.notifyListeners("ses", data: ["v": $0]) }
        k.yer = { [weak self] in self?.notifyListeners("yer", data: ["yerel": $0]) }; k.bitti = { [weak self] e in self?.notifyListeners("bitti", data: e.map { ["error": $0] } ?? [:]) }
        return k
    }()
    @objc func start(_ call: CAPPluginCall) { Kulak.izin { ok in guard ok else { return call.reject("izin") }; do { try self.kulak.basla(); call.resolve() } catch { call.reject(error.localizedDescription) } } }
    @objc func stop(_ call: CAPPluginCall) { DispatchQueue.main.async { self.kulak.dur(); call.resolve() } }
}
/// The sound of her voice, kept as it is: Kaydedici in Kulak.swift (called from src/su19/ses/kayitci.ts).
@objc(Kayit) class Kayit: CAPPlugin, CAPBridgedPlugin {
    let identifier = "Kayit", jsName = "Kayit"
    let pluginMethods: [CAPPluginMethod] = ["basla", "ara", "surdur", "dur", "birak"].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    private lazy var k: Kaydedici = { let k = Kaydedici(); k.olay = { [weak self] in self?.notifyListeners("olay", data: $0) }; return k }()
    @objc func basla(_ call: CAPPluginCall) { Kaydedici.izin { ok in guard ok else { return call.reject("izin") }; do { try self.k.basla(); call.resolve() } catch { call.reject(error.localizedDescription) } } }
    @objc func ara(_ call: CAPPluginCall) { DispatchQueue.main.async { self.k.ara(); call.resolve() } }
    @objc func surdur(_ call: CAPPluginCall) { DispatchQueue.main.async { self.k.surdur(); call.resolve() } }
    @objc func dur(_ call: CAPPluginCall) { DispatchQueue.main.async { self.k.dur { u in call.resolve(u.flatMap { self.bridge?.portablePath(fromLocalURL: $0)?.absoluteString }.map { ["url": $0] } ?? [:]) } } }
    @objc func birak(_ call: CAPPluginCall) { DispatchQueue.main.async { self.k.birak(); call.resolve() } }
}
class JournalViewController: CAPBridgeViewController {
    @objc private func isYaz() { if #available(iOS 17.0, *), YazIntent.istendi, viewIfLoaded?.window != nil, UIApplication.shared.applicationState != .background { IsYaz.ac(self) } }
    override func viewDidAppear(_ a: Bool) { super.viewDidAppear(a); isYaz() }
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridge()); bridge?.registerPluginInstance(Dinle()); bridge?.registerPluginInstance(Kayit())
        if #available(iOS 17.0, *) { for n in [YazIntent.haber, UIApplication.willEnterForegroundNotification, UIApplication.didBecomeActiveNotification] { NotificationCenter.default.addObserver(self, selector: #selector(isYaz), name: n, object: nil) } }
        // the keyboard lies over the notebook; only its height is told to the page (src/su19/klavye.ts)
        let c = NotificationCenter.default
        if let w = webView { for n in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillHideNotification, UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardDidChangeFrameNotification] { c.removeObserver(w, name: n, object: nil) } }
        c.addObserver(self, selector: #selector(keys(_:)), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        c.addObserver(self, selector: #selector(noKeys), name: UIResponder.keyboardWillHideNotification, object: nil)
    }
    @objc private func keys(_ n: Notification) {
        guard let f = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue, let v = view.window else { return }
        let h = max(0, v.bounds.height - v.convert(f, from: nil).minY); bridge?.triggerWindowJSEvent(eventName: "klavye", data: "{ \"h\": \(Int(h)) }")
    }
    @objc private func noKeys() { bridge?.triggerWindowJSEvent(eventName: "klavye", data: "{ \"h\": 0 }") }
}
