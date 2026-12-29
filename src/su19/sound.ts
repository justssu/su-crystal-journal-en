// Every sound of the journal, made on the spot with Web Audio (no files). Soft felt, glass, water and paper; nothing shrill.
// Prefs on this device: su:sound '0' = off, su:vol 0–100. Silent until the first touch or key.
import { getPref } from '../lib/prefs';

type Snd = 'tap' | 'soft' | 'paint' | 'complete' | 'drop' | 'page' | 'type' | 'remove' | 'undo' | 'error' | 'notify' | 'open' | 'close' | 'whoosh' | 'on' | 'off';
let ctx: AudioContext | null = null, out: GainNode, wet: GainNode, noise: AudioBuffer, armed = false;
let kesik = false;
/** the journal itself is quiet while her voice is recorded */
export const sesKes = (v: boolean) => { kesik = v; };
const enabled = () => !kesik && getPref('sound', '1') !== '0';
const volume = () => { const v = Number(getPref('vol', '60')); return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 60; };
export function applyVolume() { if (ctx) out.gain.setTargetAtTime((volume() / 100) ** 1.5 * 1.15, ctx.currentTime, 0.03); }

function ac(): AudioContext | null {
  if (!armed || !enabled()) return null;
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!C) return null;
      const c = (ctx = new C()); out = c.createGain(); out.gain.value = (volume() / 100) ** 1.5 * 1.15;
      const warm = c.createBiquadFilter(); warm.type = 'highshelf'; warm.frequency.value = 5200; warm.gain.value = -5; const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
      out.connect(warm); warm.connect(comp); comp.connect(c.destination);
      const n = Math.floor(c.sampleRate * 2); noise = c.createBuffer(1, n, c.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = 0.86 * b + 0.14 * w; d[i] = b * 1.6 + w * 0.25; }
      // a small, bright room, so notes do not end abruptly
      const L = Math.floor(c.sampleRate * 1.5), ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const r = ir.getChannelData(k); let z = 0; for (let i = 0; i < L; i++) { const w = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); z = 0.55 * z + 0.45 * w; r[i] = z; } }
      const conv = c.createConvolver(); conv.buffer = ir; wet = c.createGain(); wet.gain.value = 0.22; wet.connect(conv); conv.connect(out);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}
const send = (n: AudioNode, w = 1) => { n.connect(out); if (w) { const g = ctx!.createGain(); g.gain.value = w; n.connect(g); g.connect(wet); } };
/** one struck note: f Hz, strength, length, start delay, overtones [ratio, amount] */
function note(f: number, a: number, len: number, at = 0, over: [number, number][] = [[2.01, 0.22], [3.02, 0.08]], attack = 0.006) {
  const c = ctx!, t = c.currentTime + at + 0.004;
  for (const [r, k] of [[1, 1], ...over] as [number, number][]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * k, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len / Math.sqrt(r)); o.connect(g); send(g, 0.8); o.start(t); o.stop(t + len + 0.05); }
}
function air(at: number, len: number, f0: number, f1: number, a: number, q = 0.7, type: BiquadFilterType = 'bandpass', peak = 0.4) {
  const c = ctx!, t = c.currentTime + at + 0.004, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + len * peak); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); send(g, 0.35); s.start(t, Math.random()); s.stop(t + len + 0.03);
}
/** a water drop: the little bubble it leaves makes the pitch climb */
function drip(at: number, f: number, a: number) { const c = ctx!, t = c.currentTime + at + 0.004, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.1, t + 0.085); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17); o.connect(g); send(g, 1.2); o.start(t); o.stop(t + 0.2); air(at, 0.03, 2400, 1500, a * 0.14, 1.4); }
const P = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]; let pi = 0; const last: Partial<Record<Snd, number>> = {};
const GAP: Partial<Record<Snd, number>> = { tap: 0.05, soft: 0.05, type: 0.035, page: 0.3, notify: 0.6, error: 0.3, complete: 0.15 };

export function play(k: Snd, x = 1) {
  const c = ac(); if (!c) return; const now = c.currentTime; if (now - (last[k] ?? -9) < (GAP[k] ?? 0.04)) return; last[k] = now;
  switch (k) {
    case 'tap': { pi = (pi + 1 + Math.floor(Math.random() * 2)) % 5; note(P[pi], 0.055 * x, 0.32, 0, [[2.76, 0.16]], 0.004); air(0, 0.022, 1500, 900, 0.05 * x, 0.9, 'lowpass'); break; }
    case 'soft': note(P[Math.floor(Math.random() * 3)] / 2, 0.05 * x, 0.22, 0, [[2, 0.12]], 0.008); break;
    case 'paint': note(392, 0.07, 0.4, 0, [[2, 0.2], [3, 0.07]]); air(0, 0.18, 700, 1700, 0.075, 0.7); break;
    case 'drop': drip(0, 420 + Math.random() * 90, 0.15 * x); drip(0.09, 640 + Math.random() * 120, 0.05 * x); break;
    case 'complete': drip(0, 430, 0.15); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, 0.062 - i * 0.007, 0.95, 0.09 + i * 0.075)); break;
    case 'page': page(0.62 + 0.18 * x); break;
    case 'type': air(0, 0.026, 1500 + Math.random() * 700, 800, 0.045, 1.1); note(150 + Math.random() * 40, 0.02, 0.045, 0, []); break;
    case 'remove': note(392, 0.055, 0.35, 0); note(293.66, 0.05, 0.5, 0.09); air(0, 0.3, 1500, 380, 0.07, 0.6); break;
    case 'undo': note(293.66, 0.05, 0.3, 0); note(440, 0.055, 0.5, 0.09); air(0, 0.26, 420, 1500, 0.055, 0.6); break;
    case 'error': note(233.08, 0.09, 0.34, 0, [[2, 0.12]]); note(207.65, 0.085, 0.5, 0.13, [[2, 0.12]]); break;
    case 'notify': note(783.99, 0.07, 1.1, 0, [[2, 0.18], [2.99, 0.06]]); note(1046.5, 0.06, 1.3, 0.14, [[2, 0.14]]); break;
    case 'open': air(0, 0.24, 420, 1350, 0.055, 0.6); note(523.25, 0.03, 0.4, 0.05); break;
    case 'close': air(0, 0.2, 1200, 420, 0.045, 0.6, 'bandpass', 0.25); note(392, 0.024, 0.3, 0.02); break;
    case 'whoosh': air(0, 0.42, 380, 1700, 0.1, 0.55); note(659.25, 0.035, 0.6, 0.16); break;
    case 'on': drip(0, 380, 0.09); note(659.25, 0.045, 0.5, 0.05); break;
    case 'off': note(440, 0.045, 0.28, 0); drip(0.02, 260, 0.05); break;
  }
}
/** a sheet turning: air under it, the grain of the paper while it bends, a soft landing. dur = length of the turn in seconds */
export function page(dur = 0.8) {
  const c = ac(); if (!c) return;
  air(0, dur, 340, 1150, 0.15, 0.4, 'lowpass', 0.45);
  const t0 = c.currentTime + 0.01, s = c.createBufferSource(), hp = c.createBiquadFilter(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 900; bp.type = 'bandpass'; bp.Q.value = 0.55; bp.frequency.setValueAtTime(1900, t0); bp.frequency.linearRampToValueAtTime(2900, t0 + dur * 0.5); bp.frequency.linearRampToValueAtTime(1700, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); let free = t0; for (const k of Array.from({ length: 20 }, () => Math.pow(Math.random(), 0.85) * 0.8).sort((a, b) => a - b)) { const t = t0 + dur * k; if (t < free) continue; const len = 0.014 + Math.random() * 0.034, a = (0.05 + Math.random() * 0.1) * Math.sin(Math.PI * Math.min(1, k / 0.8)); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, a), t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len); free = t + len + 0.004; }
  s.connect(hp); hp.connect(bp); bp.connect(g); send(g, 0.3); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  air(dur * 0.88, 0.14, 300, 170, 0.2, 0.5, 'lowpass', 0.15);
}
/** brush on paper while drawing: call with the speed of the hand (0–1), 0 or stop() to lift it */
export function brush() {
  const c = ac(); if (!c) return { move: (_: number) => undefined, stop: () => undefined };
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 900; g.gain.value = 0; s.connect(f); f.connect(g); send(g, 0.2); s.start(0, Math.random());
  return { move: (v: number) => { const x = Math.min(1, v); g.gain.setTargetAtTime(0.02 + 0.12 * x, c.currentTime, 0.03); f.frequency.setTargetAtTime(650 + 1500 * x, c.currentTime, 0.05); }, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.05); s.stop(c.currentTime + 0.3); } };
}

const SEL = 'button, a[href], [role="button"], input[type="checkbox"], input[type="radio"], select, summary, label.chip';
export function installSounds() {
  const arm = () => { armed = true; ac(); }; document.addEventListener('pointerdown', arm, { once: true, capture: true }); document.addEventListener('keydown', arm, { once: true, capture: true });
  document.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(SEL); if (!el || (el as HTMLButtonElement).disabled || el.dataset.snd === 'none') return;
    if (el.dataset.snd) return play(el.dataset.snd as Snd);
    if (el.matches('.check, .damla, .td-check, .blk-check')) return play(el.classList.contains('on') || el.getAttribute('aria-pressed') === 'true' ? 'off' : 'complete');
    if (el.matches('input[type="checkbox"], .switch')) return play((el as HTMLInputElement).checked || el.getAttribute('aria-checked') === 'true' ? 'off' : 'on');
    if (el.matches('.btn-primary, .cr-new, .btn-danger')) return play('paint');
    if (el.matches('a[href]')) return play('soft');
    play('tap', el.matches('.btn-ghost, .icon-only') ? 0.7 : 1);
  }, { passive: true, capture: true });
  document.addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if (e.metaKey || e.ctrlKey || e.altKey || !(e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') || (t as HTMLInputElement).type === 'password') return; if (t.matches?.('input, textarea, [contenteditable="true"], [contenteditable=""]') || t.isContentEditable) play('type'); }, { passive: true, capture: true });
}

// ── room sounds for Focus: made here too, looping softly until stopped ──
export type Room = 'rain' | 'deep' | 'studio' | 'none';
let room: { g: GainNode; stop: () => void } | null = null;
export function ambient(kind: Room) {
  const old = room; room = null; if (old && ctx) { old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(old.stop, 1800); }
  if (kind === 'none') return; const c = ac(); if (!c) return;
  const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(kind === 'deep' ? 0.5 : 0.34, c.currentTime, 1.2); g.connect(out); const src: AudioScheduledSourceNode[] = []; let timer = 0;
  const hiss = (type: BiquadFilterType, f: number, q: number, a: number, lfo = 0) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.3; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = a; s.connect(b); b.connect(v); v.connect(g); s.start(); src.push(s); if (lfo) { const o = c.createOscillator(), d = c.createGain(); o.frequency.value = lfo; d.gain.value = f * 0.35; o.connect(d); d.connect(b.frequency); o.start(); src.push(o); } };
  if (kind === 'rain') { hiss('highpass', 1800, 0.3, 0.16); hiss('bandpass', 620, 0.5, 0.2, 0.07); const fall = () => { if (!room) return; drip(0, 420 + Math.random() * 900, 0.018 + Math.random() * 0.03); timer = window.setTimeout(fall, 90 + Math.random() * 520); }; timer = window.setTimeout(fall, 600); }
  if (kind === 'deep') { hiss('lowpass', 210, 0.8, 0.9, 0.05); hiss('bandpass', 420, 1.2, 0.12, 0.031); [55, 82.4, 110.2].forEach((f, i) => { const o = c.createOscillator(), v = c.createGain(), l = c.createOscillator(), d = c.createGain(); o.frequency.value = f; v.gain.value = 0.06 / (i + 1); l.frequency.value = 0.03 + i * 0.017; d.gain.value = 0.03 / (i + 1); l.connect(d); d.connect(v.gain); o.connect(v); v.connect(g); o.start(); l.start(); src.push(o, l); }); }
  if (kind === 'studio') { hiss('lowpass', 420, 0.4, 0.2, 0.04); const stroke = () => { if (!room) return; air(0, 0.35 + Math.random() * 0.5, 900 + Math.random() * 700, 1500 + Math.random() * 900, 0.03, 0.9); if (Math.random() < 0.16) note(1300 + Math.random() * 500, 0.012, 0.5); timer = window.setTimeout(stroke, 900 + Math.random() * 2600); }; timer = window.setTimeout(stroke, 500); }
  room = { g, stop: () => { clearTimeout(timer); src.forEach((s) => { try { s.stop(); } catch { /* already */ } }); g.disconnect(); } };
}
