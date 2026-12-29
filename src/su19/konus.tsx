// Talking into the journal: hold a microphone button, speak, lift the finger: the words are written. (A short tap keeps listening until the next tap.)
// While it listens a panel shows her voice moving; every writing field gets its own small microphone (installMics).
import { useEffect, useReducer, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Square } from 'lucide-react';
import { useToast } from '../components/ui';
import { freeze } from './engine';
import { kure } from './kure';
import { mik } from './mikrofon';
import { Dinleyici, dilSec, ikiDil, micSorun, sonDil, type Dil, type Rec } from './dinle';

type Phase = 'wait' | 'on' | 'end';
type Talk = { key: unknown; phase: Phase; held: boolean; text: string; local: boolean | null; lines: boolean; at: number; el: HTMLElement | null; dil: string; rec: Rec; done: (t: string) => void };
let now: Talk | null = null, sorun: ((m: string) => void) | null = null, level = 0;
const ears = new Set<() => void>(), tell = () => ears.forEach((f) => f());
export const canTalk = !!Dinleyici;
/** somebody is being listened to for words */
export const konusVar = () => !!now;

export function konusBitir() {
  const t = now; if (!t || t.phase === 'end') return;
  t.phase = 'end'; t.rec.stop(); tell();
}
function konusBasla(key: unknown, el: HTMLElement | null, done: (t: string) => void, o: { lines?: boolean; held?: boolean } = {}) {
  if (!Dinleyici || mik.kayit) return; // a recording holds the microphone
  if (now) { const same = now.key === key; konusBitir(); if (same) return; now = null; }
  const t: Talk = { key, phase: 'wait', held: !!o.held, text: '', local: null, lines: !!o.lines, at: performance.now(), el, dil: sonDil(), rec: null as never, done };
  dispatchEvent(new Event('su-mik')); now = t; level = 0; el?.setAttribute('data-dinler', ''); kulak(t); tell();
}
/** one listener for this talk; a browser gets a new one when she changes the language, and what was said before stays */
function kulak(t: Talk) {
  const rec = new Dinleyici!(), once = t.text, ara = t.lines ? '\n' : ' '; t.rec = rec; rec.lang = sonDil(); rec.interimResults = rec.continuous = true;
  const benim = () => t.rec === rec;
  rec.onresult = (e) => { if (!benim()) return; t.text = [once, ...Array.from({ length: e.results.length }, (_, i) => e.results[i][0].transcript.trim())].filter(Boolean).join(ara).trim(); if (e.dil) { t.dil = e.dil; dilSec(e.dil as Dil); } if (t.phase === 'wait') t.phase = 'on'; tell(); };
  rec.onstart = (d) => { if (!benim()) return; if (t.phase === 'wait') t.phase = 'on'; if (d?.local != null) t.local = d.local; tell(); };
  rec.onlevel = (n) => { if (now === t) level = n; };
  rec.onerror = (e) => { const m = benim() ? micSorun(e) : null; if (m) sorun?.(m); };
  rec.onend = () => { if (!benim()) return; t.el?.removeAttribute('data-dinler'); if (now === t) { now = null; tell(); } if (t.text) t.done(t.text); };
  rec.start();
}
function dilDegis(d: Dil) { const t = now; dilSec(d); if (!t || t.phase === 'end' || t.dil === d) return; t.dil = d; const old = t.rec; t.phase = 'wait'; t.rec = null as never; old.stop(); setTimeout(() => { if (now === t) kulak(t); }, 350); tell(); }
/** finger down starts, finger up after a real hold ends; a short tap leaves it listening */
function konusBas(key: unknown, el: HTMLElement, done: (t: string) => void, o?: { lines?: boolean }) {
  if (now?.key === key) return konusBitir();
  konusBasla(key, el, done, { ...o, held: true }); const mine = now, at = performance.now();
  const up = () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!mine || now !== mine) return; if (performance.now() - at > 380) konusBitir(); else { mine.held = false; tell(); } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
export function useKonus(done: (t: string) => void, o?: { lines?: boolean }) {
  const key = useRef({}).current, f = useRef(done), [, tick] = useReducer((n: number) => n + 1, 0); f.current = done;
  useEffect(() => { ears.add(tick); return () => { ears.delete(tick); if (now?.key === key) konusBitir(); }; }, [key]);
  const on = now?.key === key;
  return { on, heard: on ? now!.text : '', start: () => konusBasla(key, null, (t) => f.current(t), o), bind: {
    className: 'mik-b',
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { if (e.button) return; e.preventDefault(); konusBas(key, e.currentTarget, (t) => f.current(t), o); },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => { if (e.detail === 0) konusBasla(key, e.currentTarget, (t) => f.current(t), o); },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  } };
}

/** while it listens: her voice inside a ball of liquid glass (kure.ts), and her words as they are understood */
export function KonusHost() {
  const [, tick] = useReducer((n: number) => n + 1, 0), cv = useRef<HTMLCanvasElement>(null), toast = useToast(), t = now, live = !!t;
  useEffect(() => { ears.add(tick); sorun = (m) => toast.fail(new Error(m)); return () => { ears.delete(tick); sorun = null; }; }, [toast]);
  // the notebook rests meanwhile: all the speed belongs to her voice
  useEffect(() => {
    if (!live || !cv.current) return; freeze(true);
    const off = kure(cv.current, () => { const v = level || 0.16 + 0.1 * Math.sin(performance.now() / 310) * Math.sin(performance.now() / 730); now?.el?.style.setProperty('--ses', v.toFixed(2)); return v; }, () => (now?.phase === 'on' ? 1 : now?.phase === 'end' ? 2 : 0));
    return () => { off(); freeze(false); };
  }, [live]);
  if (!t) return null;
  const words = t.text.split(/\s+/).filter(Boolean), from = Math.max(0, words.length - 34);
  return createPortal(<div className="dinler no-glass" role="status" data-faz={t.phase} data-tut={t.held || undefined}>
    <canvas ref={cv} aria-hidden />
    <b className="dinler-b">{t.phase === 'wait' ? 'Getting ready…' : t.phase === 'end' ? 'Turning into writing…' : 'I am listening'}</b>
    <div className="dinler-dil no-i18n">{([['tr-TR', 'Türkçe'], ['en-US', 'English']] as const).map(([d, ad]) => ikiDil ? <span key={d} data-on={t.dil === d || undefined}>{ad}</span> : <button key={d} type="button" data-on={t.dil === d || undefined} aria-pressed={t.dil === d} onClick={() => dilDegis(d)}>{ad}</button>)}</div>
    {words.length ? <p className="dinler-s no-i18n">{words.slice(from).map((w, i) => <span key={`${from + i}${w}`}>{w} </span>)}</p> : <p className="dinler-n">{t.phase === 'end' ? '' : t.held ? 'Speak; lift your finger and it is written.' : 'Speak, then press Stop.'}</p>}
    {!t.held && t.phase !== 'end' && <button type="button" className="dinler-dur" onClick={konusBitir}><Square size={14} fill="currentColor" /><span>Stop</span></button>}
    {t.local != null && <small>{t.local ? 'Your voice stays on this device.' : 'Apple turns it into writing over the internet.'}</small>}
  </div>, document.getElementById('root') ?? document.body);
}

// ── a small microphone inside every writing field ──
const PLACE = '.main, .cb-right, .dialog, .scrim, .cr-scrim, .lb, .cmdk, .bell-panel', SKIP = '.akil, .yakala, .no-mik, .tbl-in, [inert], .pf-root, .mbar';
const SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/></svg>';
type Yazi = HTMLInputElement | HTMLTextAreaElement;
const pairs = new Map<Yazi, HTMLButtonElement>();
function fits(e: Yazi) {
  if (e.readOnly || e.disabled || (e instanceof HTMLInputElement && !['text', 'search'].includes(e.type)) || (e.inputMode && e.inputMode !== 'text' && e.inputMode !== 'search')) return false;
  if (/https?:|\.ics|\blink\b|e-?mail|password|\bcode\b/i.test(`${e.placeholder} ${e.getAttribute('aria-label') ?? ''} ${e.autocomplete}`)) return false;
  return e.offsetWidth >= 130 && !!e.closest(PLACE) && !e.closest(SKIP);
}
function put(e: Yazi, said: string) {
  const old = e.value.replace(/\s+$/, ''), v = old ? `${old} ${said}` : said;
  Object.getOwnPropertyDescriptor(e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(e, v);
  e.dispatchEvent(new Event('input', { bubbles: true }));
  // fields that save when they are left must hear that too
  if (document.activeElement !== e) setTimeout(() => { if (e.isConnected && document.activeElement !== e) e.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }, 90);
}
function seat(e: Yazi, b: HTMLButtonElement) {
  const s = b.offsetWidth || 34, top = e.offsetTop + (e instanceof HTMLTextAreaElement && e.offsetHeight > 60 ? e.offsetHeight - s - 6 : (e.offsetHeight - s) / 2);
  b.style.left = `${e.offsetLeft + e.offsetWidth - s - 6}px`; b.style.top = `${top}px`; b.hidden = !e.offsetWidth;
}
export function installMics() {
  if (!Dinleyici) return;
  const size = new ResizeObserver((l) => l.forEach((x) => { const b = pairs.get(x.target as Yazi); if (b) seat(x.target as Yazi, b); }));
  const scan = () => {
    pairs.forEach((b, e) => { if (!e.isConnected) { b.remove(); pairs.delete(e); size.unobserve(e); } else { if (b.previousElementSibling !== e) e.after(b); seat(e, b); } });
    document.querySelectorAll<Yazi>('#root textarea:not([data-mik]), #root input:not([data-mik])').forEach((e) => {
      if (!fits(e)) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mik mik-b'; b.title = 'Say it'; b.setAttribute('aria-label', 'Say it'); b.tabIndex = -1; b.innerHTML = SVG;
      b.addEventListener('pointerdown', (x) => { if (x.button) return; x.preventDefault(); x.stopPropagation(); konusBas(e, b, (t) => put(e, t)); });
      b.addEventListener('click', (x) => { x.preventDefault(); x.stopPropagation(); }); b.addEventListener('contextmenu', (x) => x.preventDefault());
      e.setAttribute('data-mik', ''); e.after(b); pairs.set(e, b); seat(e, b); size.observe(e);
    });
  };
  let t = 0; const soon = () => { if (!t) t = window.setTimeout(() => { t = 0; scan(); }, 140); };
  new MutationObserver((l) => { if (l.some((m) => !(m.target as Element).closest?.('.mik, .dinler'))) soon(); }).observe(document.getElementById('root')!, { childList: true, subtree: true }); soon();
}
