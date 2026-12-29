// SU'rreal desktop tools: five small glass windows that live on the desktop, under every other window.
// Each window shows one tool of the journal's own web build (mac/build/web), served from inside the app at su://app/.
import AppKit
import Carbon.HIToolbox
import ImageIO
import ServiceManagement
import UniformTypeIdentifiers
import WebKit

struct Tool { let id: String, tr: String, en: String, size: NSSize, at: NSPoint /* from the top left, before she moves it */ }
let pad: CGFloat = 48 // room round a tool for its depth and light (mac.css: .ar inset)
let tools: [Tool] = [
    Tool(id: "gun", tr: "Bugünün izi", en: "Today’s stroke", size: NSSize(width: 360, height: 142), at: NSPoint(x: 34, y: 34)),
    Tool(id: "ay", tr: "Günün eseri", en: "Artwork of the day", size: NSSize(width: 318, height: 547), at: NSPoint(x: 410, y: 116)),
    Tool(id: "isler", tr: "Görevler", en: "Tasks", size: NSSize(width: 360, height: 378), at: NSPoint(x: 34, y: 212)),
    Tool(id: "soru", tr: "Bugünden bir soru", en: "A question from today", size: NSSize(width: 360, height: 112), at: NSPoint(x: 410, y: 699)),
    Tool(id: "yakala", tr: "Aklında ne var?", en: "What’s on your mind?", size: NSSize(width: 360, height: 154), at: NSPoint(x: 34, y: 626)),
]
let turkish = Locale.preferredLanguages.first?.hasPrefix("tr") ?? false
func L(_ en: String, _ tr: String) -> String { turkish ? tr : en }

/// Serves the packed web build and the desktop picture to the tools. Nothing outside these two is reachable.
final class Files: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
    let book = Bundle.main.resourceURL!.appendingPathComponent("defter").standardizedFileURL
    var wall: Data?, ses: URL? // the recording she has just made, until the page has taken it
    func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
        guard let u = task.request.url else { return }
        var path = u.path; if path.isEmpty || path == "/" { path = "/index.html" }
        var data: Data?, mime = "application/octet-stream"
        if path.hasPrefix("/wall-") { data = wall; mime = "image/jpeg" } else if path == "/ses-kayit.m4a" { data = ses.flatMap { try? Data(contentsOf: $0) }; mime = "audio/mp4" } else {
            // /arac/… = the desktop tools, everything else = the whole journal (its own routes have no file ending)
            let tool = path.hasPrefix("/arac/"), base = tool ? root : book
            if !tool, (path as NSString).pathExtension.isEmpty { path = "/index.html" }
            let f = base.appendingPathComponent(String(path.dropFirst(tool ? 6 : 1))).standardizedFileURL
            if f.path.hasPrefix(base.path + "/") {
                data = try? Data(contentsOf: f)
                mime = ["js": "text/javascript", "css": "text/css", "html": "text/html", "json": "application/json"][f.pathExtension] ?? UTType(filenameExtension: f.pathExtension)?.preferredMIMEType ?? mime
            }
        }
        let r = HTTPURLResponse(url: u, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": mime, "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache"])!
        task.didReceive(r); task.didReceive(data ?? Data()); task.didFinish()
    }
    func webView(_ v: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Web: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}
final class Pane: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

@MainActor final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    let files = Files(), store = UserDefaults.standard, kulak = Kulak(), kayit = Kaydedici()
    var panes: [String: Pane] = [:], webs: [String: Web] = [:]
    var item: NSStatusItem!, door: NSWindow?, journal: NSWindow?, prints: [NSWindow] = [], grab: NSPoint?, hot: EventHotKeyRef?, wallN = 0, wallURL: URL?, wallSize = NSSize(width: 1, height: 1)
    let deskLevel = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)

    func applicationDidFinishLaunching(_ n: Notification) {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        item.button?.image = NSImage(systemSymbolName: "paintbrush.pointed.fill", accessibilityDescription: "SU’rreal")
        let m = NSMenu(); m.delegate = self; item.menu = m
        makeRoom(); for t in tools where !hidden(t.id) { open(t) }
        loadWall(); key(true)
        let e = NSAppleEventManager.shared().currentAppleEvent
        if e?.paramDescriptor(forKeyword: keyAEPropData)?.enumCodeValue != keyAELaunchedAsLogInItem, !CommandLine.arguments.contains("--yalniz-araclar") { openJournal() }
        let c = NSWorkspace.shared.notificationCenter
        c.addObserver(self, selector: #selector(space), name: NSWorkspace.activeSpaceDidChangeNotification, object: nil)
        c.addObserver(self, selector: #selector(space), name: NSWorkspace.didWakeNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(screens), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        NSEvent.addGlobalMonitorForEvents(matching: .mouseMoved) { _ in MainActor.assumeIsolated { self.lean() } }
        NSEvent.addLocalMonitorForEvents(matching: .mouseMoved) { e in MainActor.assumeIsolated { self.lean() }; return e }
        Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { _ in MainActor.assumeIsolated { self.loadWall() } }
    }
    func hidden(_ id: String) -> Bool { store.bool(forKey: "gizli." + id) }

    // ── the journal itself ──
    @objc func openJournal() { defteriAc(at: nil) }
    /// at = a place in the journal ("/tasks"); an open journal turns to it without loading anew, so nothing half-written is lost
    func defteriAc(at yol: String?) {
        if let yol, let v = journal?.contentView as? Web, let d = try? JSONSerialization.data(withJSONObject: [yol]) { v.evaluateJavaScript("history.pushState(null,'',\(String(decoding: d, as: UTF8.self))[0]);dispatchEvent(new PopStateEvent('popstate',{state:null}))") }
        if journal == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 880), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            w.title = "SU’rreal"; w.titlebarAppearsTransparent = true; w.titleVisibility = .hidden; w.isReleasedWhenClosed = false; w.minSize = NSSize(width: 380, height: 560)
            w.backgroundColor = NSColor(red: 0.42, green: 0.20, blue: 0.40, alpha: 1); w.appearance = NSAppearance(named: .darkAqua); w.collectionBehavior = [.fullScreenPrimary]
            let v = page("su://app" + (yol ?? "/")); w.contentView = v; w.center(); w.setFrameAutosaveName("defter"); journal = w
        }
        NSApp.activate(); journal!.makeKeyAndOrderFront(nil)
    }
    func page(_ address: String) -> Web {
        let c = config()
        c.userContentController.addUserScript(WKUserScript(source: "window.print=()=>webkit.messageHandlers.su.postMessage({t:'yazdir'});if(!crypto.randomUUID)crypto.randomUUID=()=>'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.mediaTypesRequiringUserActionForPlayback = []; c.preferences.isElementFullscreenEnabled = true
        let v = Web(frame: .zero, configuration: c); v.uiDelegate = self; v.navigationDelegate = self; v.allowsMagnification = true; v.allowsBackForwardNavigationGestures = true; v.setValue(false, forKey: "drawsBackground"); v.underPageBackgroundColor = NSColor(red: 0.10, green: 0.09, blue: 0.14, alpha: 1)
        v.load(URLRequest(url: URL(string: address)!)); return v
    }
    func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows f: Bool) -> Bool { openJournal(); return false }
    func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { false }
    // questions, file choosing, new windows and saving, as in a browser
    // her microphone button: macOS itself asks once, the page does not ask a second time
    func webView(_ v: WKWebView, decideMediaCapturePermissionsFor o: WKSecurityOrigin, initiatedBy f: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision { type == .microphone ? .grant : .prompt }
    func webView(_ v: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async { let a = NSAlert(); a.messageText = m; a.runModal() }
    func webView(_ v: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async -> Bool { let a = NSAlert(); a.messageText = m; a.addButton(withTitle: L("OK", "Tamam")); a.addButton(withTitle: L("Cancel", "Vazgeç")); return a.runModal() == .alertFirstButtonReturn }
    func webView(_ v: WKWebView, runJavaScriptTextInputPanelWithPrompt m: String, defaultText d: String?, initiatedByFrame f: WKFrameInfo) async -> String? {
        let a = NSAlert(), t = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24)); t.stringValue = d ?? ""; a.messageText = m; a.accessoryView = t; a.addButton(withTitle: L("OK", "Tamam")); a.addButton(withTitle: L("Cancel", "Vazgeç")); a.window.initialFirstResponder = t
        return a.runModal() == .alertFirstButtonReturn ? t.stringValue : nil
    }
    func webView(_ v: WKWebView, runOpenPanelWith o: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo) async -> [URL]? { let p = NSOpenPanel(); p.allowsMultipleSelection = o.allowsMultipleSelection; p.canChooseDirectories = o.allowsDirectories; return p.runModal() == .OK ? p.urls : nil }
    func webView(_ v: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        guard let u = a.request.url else { return nil }
        if u.scheme == "su" {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 960, height: 820), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false); w.title = "SU’rreal"; w.isReleasedWhenClosed = false; w.contentView = page(u.absoluteString); w.center(); w.makeKeyAndOrderFront(nil); prints.append(w)
        } else if ["https", "http", "mailto"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) }
        return nil
    }
    func webView(_ v: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ v: WKWebView, navigationResponse a: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename n: String) async -> URL? {
        let p = NSSavePanel(); p.nameFieldStringValue = n; guard p.runModal() == .OK, let u = p.url else { return nil }; try? FileManager.default.removeItem(at: u); return u
    }

    // ── windows ──
    func config() -> WKWebViewConfiguration {
        let c = WKWebViewConfiguration(); c.websiteDataStore = .default(); c.setURLSchemeHandler(files, forURLScheme: "su")
        c.userContentController.add(self, name: "su"); return c
    }
    func open(_ t: Tool) {
        if let p = panes[t.id] { p.orderFront(nil); return }
        let size = NSSize(width: t.size.width + 2 * pad, height: t.size.height + 2 * pad)
        let p = Pane(contentRect: NSRect(origin: place(t, size), size: size), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        p.isOpaque = false; p.backgroundColor = .clear; p.hasShadow = false; p.level = deskLevel; p.isReleasedWhenClosed = false; p.canHide = false; p.hidesOnDeactivate = false; p.animationBehavior = .none
        p.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]; p.identifier = NSUserInterfaceItemIdentifier(t.id); p.title = L(t.en, t.tr); p.delegate = self
        let w = Web(frame: NSRect(origin: .zero, size: size), configuration: config()); w.setValue(false, forKey: "drawsBackground"); w.underPageBackgroundColor = .clear; w.autoresizingMask = [.width, .height]; w.navigationDelegate = self
        p.contentView = w; panes[t.id] = p; webs[t.id] = w
        w.load(URLRequest(url: URL(string: "su://app/arac/index.html?a=\(t.id)&l=\(turkish ? "tr" : "en")")!)); p.orderFront(nil)
    }
    /// once: the tasks have grown from 290 to 378 points (27 Dec 2026). Their top stays where she put it, and the tools below them step down by as much; without room for that all go back in order
    func makeRoom() {
        guard !store.bool(forKey: "ray.yer") else { return }; store.set(true, forKey: "ray.yer")
        let d: CGFloat = 88; func yer(_ id: String) -> NSPoint? { store.string(forKey: "yer3." + id).map(NSPointFromString) }
        guard let i = yer("isler") else { if tools.contains(where: { yer($0.id) != nil }) { tools.forEach { store.removeObject(forKey: "yer3." + $0.id) } }; return }
        let w = tools.first { $0.id == "isler" }!.size.width
        let alt = tools.filter { t in t.id != "isler" && yer(t.id).map { $0.y + pad + t.size.height <= i.y + pad && $0.x < i.x + w && i.x < $0.x + t.size.width } ?? false }
        let ekran = NSScreen.screens.first { $0.frame.contains(NSPoint(x: i.x + pad + w / 2, y: i.y + pad + 145)) } ?? NSScreen.main ?? NSScreen.screens[0]
        if ([i.y] + alt.map { yer($0.id)!.y }).min()! + pad - d < ekran.visibleFrame.minY { tools.forEach { store.removeObject(forKey: "yer3." + $0.id) }; return }
        for id in ["isler"] + alt.map(\.id) { let p = yer(id)!; store.set(NSStringFromPoint(NSPoint(x: p.x, y: p.y - d)), forKey: "yer3." + id) }
    }
    func place(_ t: Tool, _ size: NSSize) -> NSPoint {
        if let s = store.string(forKey: "yer3." + t.id) { let p = NSPointFromString(s); if NSScreen.screens.contains(where: { $0.frame.intersects(NSRect(origin: p, size: size).insetBy(dx: 40, dy: 40)) }) { return p } }
        let v = (NSScreen.main ?? NSScreen.screens[0]).visibleFrame; return NSPoint(x: v.minX + t.at.x - pad, y: v.maxY - t.at.y + pad - size.height)
    }
    @objc func screens() { for t in tools { if let p = panes[t.id] { p.setFrameOrigin(place(t, p.frame.size)) } }; loadWall() }
    @objc func space() { loadWall() }
    /// a tool nobody can see does not paint
    func windowDidChangeOcclusionState(_ n: Notification) {
        guard let p = n.object as? NSWindow, let id = p.identifier?.rawValue else { return }
        webs[id]?.evaluateJavaScript("window.suRest && suRest(\(p.occlusionState.contains(.visible) ? "false" : "true"))")
    }
    /// the blocks of glass lean a little towards the pointer and their liquid flows, but only for the one she is near: all of them, on every move of the mouse, kept the Mac hot
    var leaned = Date.distantPast
    func lean() {
        guard Date().timeIntervalSince(leaned) > 0.1 else { return }; leaned = Date(); let m = NSEvent.mouseLocation
        for (id, p) in panes where p.occlusionState.contains(.visible) {
            let f = p.frame; guard f.insetBy(dx: -60, dy: -60).contains(m) else { continue }; let x = max(-1, min(1, (m.x - f.midX) / 700)), y = max(-1, min(1, (f.midY - m.y) / 500))
            webs[id]?.evaluateJavaScript(String(format: "window.suEgim && suEgim(%.3f,%.3f)", -x, -y))
        }
    }
    func windowDidResignKey(_ n: Notification) { if (n.object as? NSWindow) === panes["yakala"] { settle() } }

    // ── the desktop picture, so the glass bends what is really behind it ──
    /// macOS goes on showing a desktop picture whose file has been deleted; so a copy is kept whenever it can be read, and used when it is gone
    static let copy: URL? = {
        guard let u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?.appendingPathComponent("app.surreal.journal.araclar") else { return nil }
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); return u.appendingPathComponent("duvar.jpg")
    }()
    func loadWall() {
        guard let s = NSScreen.main ?? NSScreen.screens.first, let u = NSWorkspace.shared.desktopImageURL(for: s) else { return }
        if u == wallURL { return }; let kept = store.string(forKey: "duvar.yol") == u.path ? App.copy : nil
        DispatchQueue.global(qos: .utility).async {
            func read(_ f: URL) -> CGImage? { CGImageSourceCreateWithURL(f as CFURL, nil).flatMap { CGImageSourceCreateThumbnailAtIndex($0, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 3200, kCGImageSourceCreateThumbnailWithTransform: true] as CFDictionary) } }
            let own = read(u); guard let im = own ?? kept.flatMap(read) else { return }
            let d = NSMutableData(); guard let o = CGImageDestinationCreateWithData(d, UTType.jpeg.identifier as CFString, 1, nil) else { return }
            CGImageDestinationAddImage(o, im, [kCGImageDestinationLossyCompressionQuality: 0.86] as CFDictionary); CGImageDestinationFinalize(o)
            let data = d as Data, size = NSSize(width: im.width, height: im.height)
            let saved = own != nil && App.copy.map { (try? data.write(to: $0, options: .atomic)) != nil } ?? false
            DispatchQueue.main.async { if saved { self.store.set(u.path, forKey: "duvar.yol") }; self.wallURL = u; self.files.wall = data; self.wallSize = size; self.wallN += 1; self.ground() }
        }
    }
    /// tells a tool which part of the desktop picture lies under it (the picture fills the screen)
    func ground(_ only: String? = nil) {
        guard files.wall != nil else { return }
        for (id, w) in webs where only == nil || only == id {
            guard let p = panes[id], let s = (p.screen ?? NSScreen.main)?.frame else { continue }
            let k = max(s.width / wallSize.width, s.height / wallSize.height), iw = wallSize.width * k, ih = wallSize.height * k, f = p.frame
            let x = (f.minX - s.minX + (iw - s.width) / 2) / iw, y = (s.maxY - f.maxY + (ih - s.height) / 2) / ih
            w.evaluateJavaScript("window.suGround && suGround('su://app/wall-\(wallN).jpg',\(x),\(y),\(f.width / iw),\(f.height / ih))")
        }
    }

    // ── her voice (Kulak.swift, the same ears as on the phone): Turkish and English at once ──
    func dinle(_ w: WKWebView) {
        if kayit.acik { return w.evaluateJavaScript("window.suDinle&&suDinle('bitti',{\"error\":\"busy\"})") }
        func de(_ n: String, _ d: [String: Any] = [:]) { let j = (try? JSONSerialization.data(withJSONObject: d)).map { String(decoding: $0, as: UTF8.self) } ?? "{}"; w.evaluateJavaScript("window.suDinle&&suDinle('\(n)',\(j))") }
        kulak.soz = { de("soz", ["text": $0, "dil": $1]) }; kulak.ses = { de("ses", ["v": $0]) }; kulak.yer = { de("yer", ["yerel": $0]) }; kulak.bitti = { de("bitti", $0.map { ["error": $0] } ?? [:]) }
        Kulak.izin { ok in guard ok else { return de("bitti", ["error": "izin"]) }; do { try self.kulak.basla(); de("basladi") } catch { de("bitti", ["error": error.localizedDescription]) } }
    }

    // ── the sound of her voice, kept as it is (Kaydedici in Kulak.swift; the page: src/su19/ses/kayitci.ts) ──
    func kaydet(_ w: WKWebView, _ i: String) {
        func de(_ n: String, _ d: [String: Any] = [:]) { let j = (try? JSONSerialization.data(withJSONObject: d)).map { String(decoding: $0, as: UTF8.self) } ?? "{}"; w.evaluateJavaScript("window.suKayit&&suKayit('\(n)',\(j))") }
        switch i {
        case "basla":
            guard !kayit.acik else { return de("hata", ["error": "dolu"]) }; kulak.dur()
            Kaydedici.izin { ok in
                guard ok else { return de("hata", ["error": "izin"]) }
                self.kayit.olay = { d in de(d["v"] != nil ? "ses" : d["durum"] != nil ? "durum" : "hata", d) }
                do { try self.kayit.basla(); de("basladi") } catch { de("hata", ["error": error.localizedDescription]) }
            }
        case "ara": kayit.ara()
        case "surdur": kayit.surdur()
        case "dur": kayit.dur { u in self.files.ses = u; de("bitti", u == nil ? [:] : ["url": "/ses-kayit.m4a?\(Int(Date().timeIntervalSince1970 * 1000))"]) }
        case "birak": files.ses = nil; kayit.birak()
        default: break
        }
    }

    // ── words from the tools ──
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let b = m.body as? [String: Any], let t = b["t"] as? String, let w = m.webView, let win = w.window else { return }
        let mouse = NSEvent.mouseLocation
        switch t {
        case "tut": grab = NSPoint(x: mouse.x - win.frame.minX, y: mouse.y - win.frame.minY)
        case "tasi": if let g = grab { win.setFrameOrigin(NSPoint(x: mouse.x - g.x, y: mouse.y - g.y)) }
        case "birakti": grab = nil; if let v = win.screen?.visibleFrame { let f = win.frame; win.setFrameOrigin(NSPoint(x: min(max(f.minX, v.minX - pad + 6), v.maxX - f.width + pad - 6), y: min(max(f.minY, v.minY - pad + 6), v.maxY - f.height + pad - 6))) }; if let id = win.identifier?.rawValue, panes[id] != nil { store.set(NSStringFromPoint(win.frame.origin), forKey: "yer3." + id); ground(id) }
        case "hazir": if let id = win.identifier?.rawValue { ground(id) }
        case "defter": if let p = b["p"] as? String, p.hasPrefix("/"), !p.hasPrefix("//") { defteriAc(at: p) }
        case "yazdir": let o = w.printOperation(with: .shared); o.view?.frame = NSRect(x: 0, y: 0, width: 595, height: 842); o.runModal(for: win, delegate: nil, didRun: nil, contextInfo: nil)
        case "dinle": dinle(w)
        case "dinle-dur": kulak.dur()
        case "kayit": kaydet(w, b["i"] as? String ?? "")
        case "giris": signIn()
        case "girildi": door?.close(); for (_, v) in webs { v.reload() }
        case "birak", "kaydedildi": DispatchQueue.main.asyncAfter(deadline: .now() + (t == "birak" ? 0 : 1.2)) { if win === self.panes["yakala"] { win.resignKey(); self.settle() } }
        default: break
        }
    }
    @objc func signIn() {
        if door == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1060, height: 680), styleMask: [.titled, .closable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
            w.title = "SU’rreal"; w.titlebarAppearsTransparent = true; w.titleVisibility = .hidden; w.isReleasedWhenClosed = false; w.backgroundColor = NSColor(red: 0.04, green: 0.04, blue: 0.07, alpha: 1); w.center(); door = w
        }
        let v = Web(frame: .zero, configuration: config()); v.uiDelegate = self; v.navigationDelegate = self; v.setValue(false, forKey: "drawsBackground"); door!.contentView = v
        v.load(URLRequest(url: URL(string: "su://app/arac/index.html?giris&l=\(turkish ? "tr" : "en")")!)); NSApp.activate(); door!.makeKeyAndOrderFront(nil)
    }
    /// links leave for the real browser; the tools themselves stay inside the app
    func webView(_ v: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let u = a.request.url else { return .cancel }; if a.shouldPerformDownload { return .download }; if u.scheme == "su" || u.scheme == "about" || u.scheme == "blob" { return .allow }
        if let f = a.targetFrame, !f.isMainFrame { return .allow } // embedded players in the pages
        if ["https", "http", "mailto"].contains(u.scheme ?? ""), a.navigationType == .linkActivated || v === journal?.contentView { NSWorkspace.shared.open(u) }; return .cancel
    }

    // ── catching a thought from anywhere ──
    func key(_ on: Bool) {
        if let h = hot { UnregisterEventHotKey(h); hot = nil }; guard on else { return }
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in MainActor.assumeIsolated { (NSApp.delegate as! App).write() }; return noErr }, 1, &spec, nil, nil)
        RegisterEventHotKey(UInt32(kVK_Space), UInt32(controlKey | optionKey), EventHotKeyID(signature: OSType(0x53557272), id: 1), GetApplicationEventTarget(), 0, &hot)
    }
    @objc func write() {
        let t = tools.first { $0.id == "yakala" }!; if panes["yakala"] == nil { store.set(false, forKey: "gizli.yakala"); open(t) }
        guard let p = panes["yakala"], let w = webs["yakala"] else { return }
        p.level = .floating; p.makeKeyAndOrderFront(nil); p.makeFirstResponder(w); w.evaluateJavaScript("window.dispatchEvent(new Event('su-yaz'))")
    }
    func settle() { guard let p = panes["yakala"], p.level != deskLevel else { return }; p.level = deskLevel; p.orderFront(nil) }

    @objc func toggle(_ i: NSMenuItem) {
        guard let id = i.representedObject as? String, let t = tools.first(where: { $0.id == id }) else { return }
        if hidden(id) { store.set(false, forKey: "gizli." + id); open(t) } else { store.set(true, forKey: "gizli." + id); panes[id]?.close(); panes[id] = nil; webs[id]?.configuration.userContentController.removeAllScriptMessageHandlers(); webs[id] = nil }
    }
    @objc func tidy() { for t in tools { store.removeObject(forKey: "yer3." + t.id); if let p = panes[t.id] { p.setFrameOrigin(place(t, p.frame.size)) } }; ground() }
    @objc func atLogin() { do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } } catch { NSSound.beep() } }
}

extension App: NSMenuDelegate {
    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ t: String, _ s: Selector, _ on: Bool? = nil, _ o: String? = nil) { let i = NSMenuItem(title: t, action: s, keyEquivalent: ""); i.target = self; i.representedObject = o; if let on { i.state = on ? .on : .off }; m.addItem(i) }
        add(L("Open my journal", "Defterimi aç"), #selector(openJournal)); add(L("Write something   ⌃⌥ Space", "Bir şey yaz   ⌃⌥ Boşluk"), #selector(write)); m.addItem(.separator())
        for t in tools { add(L(t.en, t.tr), #selector(toggle(_:)), !hidden(t.id), t.id) }; m.addItem(.separator())
        add(L("Put them back in order", "Yerlerine diz"), #selector(tidy)); add(L("Sign in…", "Giriş yap…"), #selector(signIn))
        add(L("Open when the Mac starts", "Mac açılınca açılsın"), #selector(atLogin), SMAppService.mainApp.status == .enabled); m.addItem(.separator())
        let q = NSMenuItem(title: L("Quit", "Kapat"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"); m.addItem(q)
    }
}

@main struct Main { @MainActor static func main() { let a = NSApplication.shared, d = App(); a.setActivationPolicy(.regular); a.delegate = d; let e = NSMenu(), h = NSMenuItem(), i = NSMenuItem(), k = NSMenuItem(); [h, i, k].forEach(e.addItem); let am = NSMenu(title: "SU’rreal"); am.addItem(NSMenuItem(title: L("Hide", "Gizle"), action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")); am.addItem(NSMenuItem(title: L("Quit", "Kapat"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")); h.submenu = am; let wm = NSMenu(title: L("Window", "Pencere")); wm.addItem(NSMenuItem(title: L("Close window", "Pencereyi kapat"), action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")); wm.addItem(NSMenuItem(title: L("Minimise", "Küçült"), action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")); k.submenu = wm; let s = NSMenu(title: "Edit"); for (t, c, k) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] { s.addItem(NSMenuItem(title: t, action: Selector((c)), keyEquivalent: k)) }; i.submenu = s; a.mainMenu = e; withExtendedLifetime(d) { a.run() } } }
