import AVFoundation
import NaturalLanguage
import Speech
#if os(iOS)
import UIKit
#endif

/// Her voice becomes writing, in Turkish and in English at once (iPhone and Mac use this same file).
/// Two listeners hear the same words, one for each language. When she pauses, the sentence is closed, both say how sure they are,
/// and the surer one is written. So every sentence may be in the other language, and nothing has to be chosen before.
final class Kulak {
    var soz: (String, String) -> Void = { _, _ in }, ses: (Float) -> Void = { _ in }, yer: (Bool) -> Void = { _ in }, bitti: (String?) -> Void = { _ in }

    private final class Yol { // one listener
        let dil: String, r: SFSpeechRecognizer; var q: SFSpeechAudioBufferRecognitionRequest?, task: SFSpeechRecognitionTask?, text = "", guven: Float = 0, durdu = false, tekrar = 0, yerel: Bool
        init?(_ d: String) { guard let r = SFSpeechRecognizer(locale: Locale(identifier: d)) else { return nil }; self.r = r; dil = d; yerel = r.supportsOnDeviceRecognition }
    }
    private final class Cumle { // one sentence: its sound is kept until it is written, so a listener that stumbled can hear it again
        var yollar: [Yol] = [], parca: [AVAudioPCMBuffer] = [], kapali = false, basladi = false, secim: Yol?, bitti = false, dogdu = Date(), kapandi = Date()
    }
    private let engine = AVAudioEngine(), diller = ["tr-TR", "en-US"]
    private var cumleler: [Cumle] = [], wanted = false, taban: Float = 0.25, sessiz = Date(), tur = 0, yerelMi: Bool?, bos = 0
    private var son: String { get { UserDefaults.standard.string(forKey: "kulak-dil") ?? (Locale.preferredLanguages.contains { $0.hasPrefix("tr") } ? "tr-TR" : "en-US") } set { UserDefaults.standard.set(newValue, forKey: "kulak-dil") } }

    static func izin(_ f: @escaping (Bool) -> Void) { SFSpeechRecognizer.requestAuthorization { ok in AVCaptureDevice.requestAccess(for: .audio) { mic in DispatchQueue.main.async { f(ok == .authorized && mic) } } } }

    func basla() throws {
        kapatHepsi(); cumleler = []; tur += 1; yerelMi = nil; taban = 0.25; sessiz = Date(); bos = 0
        guard diller.contains(where: { SFSpeechRecognizer(locale: Locale(identifier: $0)) != nil }) else { throw NSError(domain: "Kulak", code: 1, userInfo: [NSLocalizedDescriptionKey: "busy"]) }
        #if os(iOS)
        let s = AVAudioSession.sharedInstance(); try s.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker]); try s.setActive(true, options: .notifyOthersOnDeactivation)
        #endif
        let node = engine.inputNode, f = node.outputFormat(forBus: 0)
        guard f.sampleRate > 0, f.channelCount > 0 else { throw NSError(domain: "Kulak", code: 2, userInfo: [NSLocalizedDescriptionKey: "no microphone"]) }
        cumleler = [Cumle()]; let n = tur
        node.removeTap(onBus: 0); node.installTap(onBus: 0, bufferSize: 2048, format: f) { [weak self] b, _ in
            guard let d = b.floatChannelData?[0], b.frameLength > 0 else { return }
            var sum: Float = 0; for i in stride(from: 0, to: Int(b.frameLength), by: 4) { sum += d[i] * d[i] }
            let v = min(1, max(0, (20 * log10(sqrt(sum / Float(max(1, b.frameLength / 4))) + 1e-7) + 58) / 42))
            DispatchQueue.main.async { guard let self, self.tur == n else { return }; self.duy(b, v) }
        }
        engine.prepare(); try engine.start(); wanted = true; ac(cumleler[0])
    }
    func dur() {
        guard wanted else { return }; wanted = false; let n = tur
        // the last syllable is still in the air when the finger lifts
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in guard let self, self.tur == n else { return }; self.sustur(); if let c = self.cumleler.last { self.kapat(c) }; self.ilerle() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5.5) { [weak self] in guard let self, self.tur == n else { return }; self.cumleler.forEach { if !$0.bitti { self.sec($0) } }; self.son_(nil) }
    }

    // ── hearing ──
    private func duy(_ b: AVAudioPCMBuffer, _ v: Float) {
        ses(v); guard let c = cumleler.last, !c.kapali else { return }
        c.parca.append(b); c.yollar.forEach { if !$0.durdu { $0.q?.append(b) } }
        taban += (min(v, taban + 0.25) - taban) * (v < taban ? 0.2 : 0.004) // how loud the room itself is
        if v > taban + 0.14 { sessiz = Date() }
        let dolu = c.yollar.contains { !$0.text.isEmpty }
        // a pause closes the sentence; a very long one is closed anyway
        if wanted, dolu && Date().timeIntervalSince(sessiz) > 1.1 || Date().timeIntervalSince(c.dogdu) > 50 { kapat(c); cumleler.append(Cumle()); sessiz = Date() }
        ilerle()
    }
    /// the next sentence gets its listeners when the one before it is written; until then its sound waits
    private func ilerle() {
        guard let i = cumleler.firstIndex(where: { !$0.bitti }) else { if !wanted { son_(nil) }; return }
        let c = cumleler[i]; if !c.basladi { ac(c) }
        if c.kapali, Date().timeIntervalSince(c.kapandi) > 4 { sec(c); ilerle() }
    }
    private func ac(_ c: Cumle) {
        c.basladi = true; c.yollar = diller.compactMap { Yol($0) }.filter { $0.r.isAvailable || $0.yerel }
        if c.yollar.isEmpty { c.bitti = true; return son_("busy") }
        c.yollar.forEach { sor($0, c) }
    }
    private func sor(_ y: Yol, _ c: Cumle) {
        let q = SFSpeechAudioBufferRecognitionRequest(); q.shouldReportPartialResults = true; if #available(iOS 16, macOS 13, *) { q.addsPunctuation = true }
        q.requiresOnDeviceRecognition = y.yerel; y.q = q; y.durdu = false; let n = tur
        c.parca.forEach { q.append($0) }; if c.kapali { q.endAudio() }
        if yerelMi != y.yerel, yerelMi != false { yerelMi = y.yerel; yer(y.yerel) } // her voice stays on the device only when both languages can
        y.task = y.r.recognitionTask(with: q) { [weak self, weak y, weak c] res, err in
            DispatchQueue.main.async {
                guard let self, let y, let c, self.tur == n, y.q === q, !c.bitti else { return }
                if let t = res?.bestTranscription, !t.formattedString.isEmpty {
                    y.text = t.formattedString; let g = t.segments.map(\.confidence).filter { $0 > 0 }; if !g.isEmpty { y.guven = g.reduce(0, +) / Float(g.count) }; self.goster()
                }
                guard err != nil || res?.isFinal == true else { return }
                y.durdu = true
                // the device has no words of its own for this language yet: ask Apple, with the same sound
                if err != nil, y.text.isEmpty, y.yerel, y.r.isAvailable, y.tekrar == 0, Self.sozluk(err) { y.yerel = false; y.tekrar = 1; return self.sor(y, c) }
                if !c.kapali, c.yollar.allSatisfy({ $0.durdu }) || !y.text.isEmpty { if self.wanted, self.cumleler.last === c { self.kapat(c); self.cumleler.append(Cumle()) } }
                self.karar(c)
            }
        }
    }
    private static func sozluk(_ e: Error?) -> Bool { let x = (e as NSError?); return x?.domain == "kLSRErrorDomain" || x?.code == 102 || x?.code == 201 || x?.code == 1101 }
    private func kapat(_ c: Cumle) { guard !c.kapali else { return }; c.kapali = true; c.kapandi = Date(); c.yollar.forEach { if !$0.durdu { $0.q?.endAudio() } }; karar(c) }
    private func karar(_ c: Cumle) {
        guard c.kapali, c.basladi, !c.bitti, c.yollar.allSatisfy({ $0.durdu }) else { return }
        // some devices let only one listener hear at a time: the other one hears the kept sound now
        if c.yollar.contains(where: { !$0.text.isEmpty }), let y = c.yollar.first(where: { $0.text.isEmpty && $0.tekrar < 2 }) { y.tekrar = 2; return sor(y, c) }
        sec(c); ilerle()
    }
    private func sec(_ c: Cumle) {
        let d = c.yollar.filter { !$0.text.isEmpty }; c.secim = d.max { puan($0) < puan($1) }; c.bitti = true; c.yollar.forEach { $0.task?.cancel(); $0.q = nil }; c.parca = []
        if let s = c.secim { son = s.dil; bos = 0; goster() } else if Date().timeIntervalSince(c.dogdu) < 1 { bos += 1; if bos > 4 { son_("stopped") } } // nobody can listen just now
    }
    /// how sure the listener is, whether its words look like its own language, and a little trust in the language she spoke last
    private func puan(_ y: Yol) -> Double {
        let n = NLLanguageRecognizer(); n.languageConstraints = [.turkish, .english]; n.processString(y.text); let p = n.languageHypotheses(withMaximum: 2)[y.dil.hasPrefix("tr") ? .turkish : .english] ?? 0.5
        return Double(y.guven > 0 ? y.guven : 0.5) + 0.25 * p + (y.dil == son ? 0.04 : 0)
    }
    /// everything written so far; the sentence in the air is shown in the language that looks likelier at this moment
    private func goster() {
        var dil = son; let t = cumleler.compactMap { c -> String? in let y = c.secim ?? c.yollar.filter { !$0.text.isEmpty }.max { puan($0) < puan($1) }; if let y { dil = y.dil }; return y?.text }
        if !t.isEmpty { soz(t.joined(separator: " "), dil) }
    }
    private func son_(_ e: String?) { guard tur > 0 else { return }; tur += 1; kapatHepsi(); bitti(e) }
    private func sustur() { if engine.isRunning { engine.stop() }; engine.inputNode.removeTap(onBus: 0) }
    private func kapatHepsi() {
        wanted = false; if engine.isRunning { sustur() }; cumleler.forEach { $0.yollar.forEach { $0.task?.cancel() } }
        #if os(iOS)
        try? AVAudioSession.sharedInstance().setCategory(.ambient); try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        #endif
    }
}

/// Keeps the sound of her voice (iPhone and Mac): AAC in an .m4a file, which plays on an iPhone, a Mac and in Chrome.
/// The file here is only the working copy; the page writes the sound into its own store the moment she stops, then lets it go.
final class Kaydedici: NSObject, AVAudioRecorderDelegate {
    var olay: ([String: Any]) -> Void = { _ in }
    private(set) var acik = false
    private var r: AVAudioRecorder?, saat: Timer?, son: ((URL?) -> Void)?, bitik = false
    static func izin(_ f: @escaping (Bool) -> Void) { AVCaptureDevice.requestAccess(for: .audio) { ok in DispatchQueue.main.async { f(ok) } } }
    private static func hata(_ s: String) -> NSError { NSError(domain: "Kaydedici", code: 1, userInfo: [NSLocalizedDescriptionKey: s]) }

    func basla() throws {
        birak(); guard AVCaptureDevice.default(for: .audio) != nil else { throw Self.hata("mikrofon") }
        #if os(iOS)
        let s = AVAudioSession.sharedInstance(); try s.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP]); try s.setActive(true)
        UIApplication.shared.isIdleTimerDisabled = true // the screen would lock while she speaks, and the sound would stop
        let c = NotificationCenter.default
        c.addObserver(self, selector: #selector(kesildi(_:)), name: AVAudioSession.interruptionNotification, object: nil)
        c.addObserver(self, selector: #selector(arkada), name: UIApplication.didEnterBackgroundNotification, object: nil)
        #endif
        let u = FileManager.default.temporaryDirectory.appendingPathComponent("ses-\(UUID().uuidString).m4a")
        do {
            let y = try AVAudioRecorder(url: u, settings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44_100, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 64_000])
            y.delegate = self; y.isMeteringEnabled = true; guard y.record() else { throw Self.hata("kayit") }
            r = y; acik = true
        } catch { sal(); throw error }
        let t = Timer(timeInterval: 0.05, repeats: true) { [weak self] _ in guard let self, let r = self.r, r.isRecording else { return }; r.updateMeters(); self.olay(["v": min(1, max(0, (r.averagePower(forChannel: 0) + 58) / 42))]) }
        RunLoop.main.add(t, forMode: .common); saat = t
    }
    func ara() { r?.pause() }
    func surdur() {
        #if os(iOS)
        try? AVAudioSession.sharedInstance().setActive(true)
        #endif
        if r?.record() != true { olay(["durum": "ara"]) }
    }
    /// closes the file and hands it over
    func dur(_ f: @escaping (URL?) -> Void) {
        guard let r else { return f(nil) }; if bitik { return f(r.url) }
        son = f; r.stop(); DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.ver() }
    }
    func birak() { saat?.invalidate(); saat = nil; son = nil; if let r { r.delegate = nil; r.stop(); r.deleteRecording(); try? FileManager.default.removeItem(at: r.url) }; r = nil; bitik = false; if acik { sal() } }
    private func ver() { let f = son; son = nil; f?(r?.url) }
    private func sal() {
        acik = false
        #if os(iOS)
        NotificationCenter.default.removeObserver(self); UIApplication.shared.isIdleTimerDisabled = false
        try? AVAudioSession.sharedInstance().setCategory(.ambient); try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        #endif
    }
    func audioRecorderDidFinishRecording(_ x: AVAudioRecorder, successfully ok: Bool) { DispatchQueue.main.async { guard x === self.r else { return }; self.bitik = true; self.saat?.invalidate(); if self.son != nil { self.ver() } else { self.olay(["error": "kesildi"]) } } }
    func audioRecorderEncodeErrorDidOccur(_ x: AVAudioRecorder, error: Error?) { DispatchQueue.main.async { guard x === self.r else { return }; self.olay(["error": "kesildi"]) } }
    #if os(iOS)
    /// a phone call: it waits, and she goes on afterwards
    @objc private func kesildi(_ n: Notification) { guard (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue else { return }; DispatchQueue.main.async { self.r?.pause(); self.olay(["durum": "ara"]) } }
    /// the journal was left: what was said until now is closed and kept, because the phone may end the app
    @objc private func arkada() {
        guard acik, !bitik, son == nil else { return }; var i = UIBackgroundTaskIdentifier.invalid
        i = UIApplication.shared.beginBackgroundTask { UIApplication.shared.endBackgroundTask(i) }; olay(["error": "arka"])
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { UIApplication.shared.endBackgroundTask(i) }
    }
    #endif
}
