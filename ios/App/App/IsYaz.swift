import SwiftUI
import UIKit

/// The small writing box behind the "+" of the task widgets: her own keyboard is up at once, Return keeps the task and is ready for the next one.
/// It lies over the journal and does not wait for it: a task is a file on the phone the moment she presses Return (Ortak/Isler.swift).
@available(iOS 17.0, *) struct IsYaz: View {
    let kapat: () -> Void, tr = IsDepo.tr
    @State private var v = ""; @State private var yeni: [String] = []; @FocusState private var odak: Bool
    var dolu: Bool { !v.trimmingCharacters(in: .whitespaces).isEmpty }
    func ekle() {
        guard dolu else { return kapat() }
        IsDepo.yeni(v); withAnimation(.snappy) { yeni.insert({ let y = IsDepo.ayir(v); return y.ad + (y.soz.map { " · " + $0 } ?? "") }(), at: 0) }; v = ""; odak = true
        UIImpactFeedbackGenerator(style: .soft).impactOccurred()
        Task { await Kilit.tazele(); isleriCiz(); await IsDepo.gonder() }
    }
    var body: some View {
        ZStack(alignment: .bottom) {
            Color.black.opacity(0.72).ignoresSafeArea().onTapGesture { ekleyipKapat() }.accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 14) {
                HStack { Text(IsDepo.ayir(v).soz ?? (tr ? "Bugün için bir iş" : "A task for today")).font(.system(size: 20, weight: .bold)); Spacer(); Button(tr ? "Bitti" : "Done") { ekleyipKapat() }.font(.system(size: 17, weight: .semibold)).frame(minHeight: 44) }
                ForEach(Array(yeni.prefix(3).enumerated()), id: \.offset) { _, t in Label(t, systemImage: "checkmark").font(.system(size: 16, weight: .medium)).foregroundStyle(.white.opacity(0.75)).lineLimit(1) }
                HStack(spacing: 10) {
                    TextField("", text: $v, prompt: Text(tr ? "Ne yapılacak?" : "What needs doing?").foregroundStyle(.white.opacity(0.6))).focused($odak).submitLabel(.done).onSubmit(ekle).font(.system(size: 19, weight: .medium)).padding(.horizontal, 16).frame(height: 52).background(.white.opacity(0.12), in: RoundedRectangle(cornerRadius: 17)).overlay(RoundedRectangle(cornerRadius: 17).strokeBorder(.white.opacity(0.45)))
                    Button(action: ekle) { Image(systemName: "arrow.up").font(.system(size: 20, weight: .heavy)).foregroundStyle(.black).frame(width: 52, height: 52).background(.white.opacity(dolu ? 1 : 0.4), in: Circle()) }.disabled(!dolu).accessibilityLabel(tr ? "Ekle" : "Add")
                }
            }.foregroundStyle(.white).padding(20).background(Color(white: 0.09), in: RoundedRectangle(cornerRadius: 28)).overlay(RoundedRectangle(cornerRadius: 28).strokeBorder(.white.opacity(0.28))).padding(.horizontal, 12).padding(.bottom, 12)
        }.onAppear { odak = true }
    }
    /// what stands in the line is never thrown away
    func ekleyipKapat() { if dolu { ekle() }; kapat() }

    @MainActor static func ac(_ kok: UIViewController?) {
        YazIntent.istendi = false; guard let kok, !(kok.presentedViewController is UIHostingController<IsYaz>) else { return }
        let h = UIHostingController(rootView: IsYaz { [weak kok] in kok?.dismiss(animated: true); WidgetBridge.me?.notifyListeners("kuyruk", data: [:]) })
        h.view.backgroundColor = .clear; h.modalPresentationStyle = .overFullScreen; h.modalTransitionStyle = .crossDissolve; h.overrideUserInterfaceStyle = .dark
        kok.present(h, animated: false)
    }
}
