// Keeps the sound of her voice. In the phone app and the Mac app the app itself records (Kaydedici in Kulak.swift: AAC in an .m4a file);
// in a browser MediaRecorder does, AAC first because it plays on iPhone, Mac and in Chrome alike.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { platform } from '../../lib/platform';

type Durum = 'kayit' | 'ara';
export type Kayitci = { ara(): void; surdur(): void; /** the sound, or null when there is none */ dur(): Promise<Blob | null>; /** the sound is safe elsewhere (or not wanted): forget the working copy */ birak(): void };
type Kulaklar = { ses: (v: number) => void; durum: (d: Durum) => void; hata: (m: string) => void };
type Haber = { v?: number; durum?: Durum; url?: string; error?: string };
export class SesHata extends Error { constructor(public tur: 'izin' | 'yok' | 'baska') { super(tur); } }

const mac = typeof window === 'undefined' ? undefined : (window as unknown as { webkit?: { messageHandlers?: { su?: { postMessage(m: object): void } } } }).webkit?.messageHandlers?.su;
export const macApp = !!mac;
const Phone = registerPlugin<{ basla(): Promise<void>; ara(): Promise<void>; surdur(): Promise<void>; dur(): Promise<{ url?: string }>; birak(): Promise<void>; addListener(n: 'olay', f: (d: Haber) => void): Promise<PluginListenerHandle> }>('Kayit');
const TURLER = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
export const kaydedilir = platform === 'ios' || !!mac || (typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia);
const al = async (url?: string) => { if (!url) return null; const r = await fetch(url); if (!r.ok) throw new SesHata('baska'); const b = await r.blob(); return b.size > 200 ? new Blob([b], { type: 'audio/mp4' }) : null; };
const neden = (m?: string) => new SesHata(/izin/.test(m ?? '') ? 'izin' : /mikrofon/.test(m ?? '') ? 'yok' : 'baska');

async function telefon(k: Kulaklar): Promise<Kayitci> {
  const kulak = await Phone.addListener('olay', (d) => { if (d.v != null) k.ses(d.v); if (d.durum) k.durum(d.durum); if (d.error) k.hata(d.error); });
  try { await Phone.basla(); } catch (x) { void kulak.remove(); throw neden((x as Error).message); }
  return { ara: () => void Phone.ara(), surdur: () => void Phone.surdur(), dur: async () => { const { url } = await Phone.dur(); void kulak.remove(); return al(url); }, birak: () => { void kulak.remove(); void Phone.birak(); } };
}
function bilgisayar(k: Kulaklar): Promise<Kayitci> {
  const W = window as unknown as { suKayit?: (n: string, d: Haber) => void }, de = (i: string) => mac!.postMessage({ t: 'kayit', i });
  return new Promise((tamam, olmadi) => {
    let bitti: ((u?: string) => void) | null = null;
    W.suKayit = (n, d) => { if (n === 'ses') k.ses(d.v ?? 0); else if (n === 'durum') k.durum(d.durum!); else if (n === 'bitti') bitti?.(d.url); else if (n === 'hata') { olmadi(neden(d.error)); k.hata(d.error ?? ''); }
      else if (n === 'basladi') tamam({ ara: () => de('ara'), surdur: () => de('surdur'), dur: () => new Promise<string | undefined>((r) => { bitti = r; de('dur'); }).then(al), birak: () => { delete W.suKayit; de('birak'); } }); };
    de('basla');
  });
}
async function tarayici(k: Kulaklar): Promise<Kayitci> {
  let s: MediaStream; try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (x) { throw new SesHata((x as Error).name === 'NotAllowedError' || (x as Error).name === 'SecurityError' ? 'izin' : (x as Error).name === 'NotFoundError' ? 'yok' : 'baska'); }
  const tur = TURLER.find((t) => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(s, { ...(tur ? { mimeType: tur } : {}), audioBitsPerSecond: 64000 }), parca: Blob[] = [];
  const c = new AudioContext(), a = c.createAnalyser(), d = new Float32Array(1024); a.fftSize = 1024; c.createMediaStreamSource(s).connect(a); void c.resume();
  const olc = setInterval(() => { if (r.state !== 'recording') return; a.getFloatTimeDomainData(d); let n = 0; for (const x of d) n += x * x; k.ses(Math.max(0, Math.min(1, (20 * Math.log10(Math.sqrt(n / d.length) + 1e-7) + 58) / 42))); }, 50);
  let kapali = false; const kapat = () => { if (kapali) return; kapali = true; clearInterval(olc); s.getTracks().forEach((t) => t.stop()); void c.close(); };
  const son = new Promise<void>((ok) => { r.onstop = () => { kapat(); ok(); }; });
  r.ondataavailable = (e) => { if (e.data.size) parca.push(e.data); }; r.onerror = () => k.hata('kayit'); r.start(1000);
  // the microphone was pulled out or taken away: what was said until then stays
  s.getAudioTracks()[0]?.addEventListener('ended', () => { if (r.state !== 'inactive') k.durum('ara'); });
  return { ara: () => { if (r.state === 'recording') r.pause(); }, surdur: () => { if (r.state === 'paused') r.resume(); }, dur: async () => { if (r.state !== 'inactive') r.stop(); await son; return parca.length ? new Blob(parca, { type: (r.mimeType || tur || 'audio/mp4').split(';')[0] }) : null; }, birak: () => { if (r.state !== 'inactive') r.stop(); kapat(); } };
}
export const kayitBaslat = (k: Kulaklar): Promise<Kayitci> => (platform === 'ios' ? telefon(k) : mac ? bilgisayar(k) : tarayici(k));
