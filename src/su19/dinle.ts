// Her voice becomes writing. In the phone app and the Mac app Turkish and English are heard at once (Kulak.swift): every sentence is written in the
// language it was spoken in. A browser can hear only one language at a time: there the language is chosen in the panel, and remembered.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { platform } from '../lib/platform';

export type Dil = 'tr-TR' | 'en-US';
export type Rec = { lang: string; interimResults: boolean; continuous: boolean; onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } }; length: number }; dil?: string }) => void; onend: () => void; onerror: (e?: { error?: string }) => void; onstart?: (d?: { local?: boolean }) => void; onlevel?: (n: number) => void; start: () => void; stop: () => void };
type Made = new () => Rec;
type Haber = { yerel?: boolean; text?: string; dil?: string; error?: string; v?: number };
type Olay = 'soz' | 'bitti' | 'ses' | 'yer';
const Phone = registerPlugin<{ start(): Promise<void>; stop(): Promise<void>; addListener(n: Olay, f: (d: Haber) => void): Promise<PluginListenerHandle> }>('Dinle');
const mac = typeof window === 'undefined' ? undefined : (window as unknown as { webkit?: { messageHandlers?: { su?: { postMessage(m: object): void } } } }).webkit?.messageHandlers?.su;
/** the app itself listens, in both languages */
export const ikiDil = platform === 'ios' || !!mac;

/** always ends when Stop is pressed, even when the listener itself has gone silent */
abstract class AppRec implements Rec {
  lang = ''; interimResults = true; continuous = true; protected over = false;
  onresult: Rec['onresult'] = () => undefined; onend: Rec['onend'] = () => undefined; onerror: Rec['onerror'] = () => undefined; onstart?: Rec['onstart']; onlevel?: Rec['onlevel'];
  protected end(error?: string) { if (this.over) return; this.over = true; this.birak(); if (error) this.onerror({ error }); this.onend(); }
  protected haber(n: string, d: Haber) {
    if (this.over) return;
    if (n === 'soz' && d.text) this.onresult({ results: { length: 1, 0: { 0: { transcript: d.text } } }, dil: d.dil }); else if (n === 'ses') this.onlevel?.(d.v ?? 0); else if (n === 'yer') this.onstart?.({ local: !!d.yerel }); else if (n === 'basladi') this.onstart?.(); else if (n === 'bitti') this.end(d.error);
  }
  protected abstract birak(): void; protected abstract dur(): void; abstract start(): void;
  stop() { this.dur(); setTimeout(() => this.end(), 7000); }
}
class PhoneRec extends AppRec {
  private ears: PluginListenerHandle[] = [];
  protected birak() { this.ears.forEach((e) => void e.remove()); }
  async start() {
    try {
      for (const n of ['soz', 'bitti', 'ses', 'yer'] as const) this.ears.push(await Phone.addListener(n, (d) => this.haber(n, d)));
      if (this.over) return this.birak(); await Phone.start(); if (this.over) void Phone.stop(); else this.onstart?.();
    } catch (x) { this.end((x as Error).message || 'mic'); }
  }
  protected dur() { void Phone.stop().catch(() => undefined); }
}
class MacRec extends AppRec {
  start() { (window as unknown as { suDinle?: (n: string, d: Haber) => void }).suDinle = (n, d) => this.haber(n, d); mac!.postMessage({ t: 'dinle' }); }
  protected birak() { delete (window as unknown as { suDinle?: unknown }).suDinle; }
  protected dur() { mac!.postMessage({ t: 'dinle-dur' }); }
}
function browserRec(): Made | null {
  const W = window as unknown as Record<string, Made>, B = W['SpeechRecognition'] ?? W['webkitSpeechRecognition']; if (!B) return null;
  return function make() {
    const r = new B(), stop = r.stop.bind(r), start = r.start.bind(r); let over = false, sus = () => undefined as void;
    r.start = () => { start(); void duyum((v) => r.onlevel?.(v)).then((f) => { if (over) f(); else sus = f; }); };
    // a listener that never started cannot end by itself: Stop still has to work
    r.stop = () => { try { stop(); } catch { /* it was not running */ } setTimeout(() => { if (!over) { over = true; sus(); r.onend(); } }, 1200); };
    const seal = () => { const f = r.onend; r.onend = () => { if (over) return; over = true; sus(); f.call(r); }; }; queueMicrotask(seal);
    return r;
  } as unknown as Made;
}
/** how loud she is, for the picture of her voice (Safari gives the microphone to one listener only: there the picture breathes by itself) */
async function duyum(f: (v: number) => void): Promise<() => void> {
  if (!/Chrom|Firefox/.test(navigator.userAgent)) return () => undefined;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }), c = new AudioContext(), a = c.createAnalyser(), d = new Float32Array(1024); a.fftSize = 1024; c.createMediaStreamSource(s).connect(a);
    const i = setInterval(() => { a.getFloatTimeDomainData(d); let n = 0; for (const x of d) n += x * x; f(Math.max(0, Math.min(1, (20 * Math.log10(Math.sqrt(n / d.length) + 1e-7) + 58) / 42))); }, 45);
    return () => { clearInterval(i); s.getTracks().forEach((t) => t.stop()); void c.close(); };
  } catch { return () => undefined; }
}
export const sonDil = (): Dil => { const d = localStorage.getItem('su-konus-dil'); return d === 'tr-TR' || d === 'en-US' ? d : navigator.languages?.some((l) => l.startsWith('tr')) || localStorage.getItem('su-lang') === 'tr' ? 'tr-TR' : 'en-US'; };
export const dilSec = (d: Dil) => localStorage.setItem('su-konus-dil', d);
export const Dinleyici: Made | null = platform === 'ios' ? PhoneRec : mac ? MacRec : typeof window === 'undefined' ? null : browserRec();
/** what to tell her when it could not listen; null = nothing worth saying (she just stayed silent) */
export const micSorun = (e?: { error?: string }) => (!e?.error || /no-speech|aborted/.test(e.error) ? null : /not-allowed|service-not-allowed|izin/.test(e.error) ? 'The microphone is not allowed. Open Settings → SU’rreal and turn on Microphone and Speech Recognition.' : 'It could not listen just now. Please try again.');
