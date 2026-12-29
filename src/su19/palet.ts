// The palette clock: one of her 18 Prizma palettes wears the whole app, then flows into the next one. It is read from the time of
// day, so the journal, the desktop tools and the phone show the same palette at the same moment.
import { eni } from '../lib/ekran';
import { PALETLER, acik, hexOf, koyu, type Palet } from './prizma';

/** seconds a palette stays, and how many of them (at the end) it needs to flow into the next (the phone widget uses the same numbers) */
const SURE = 50, GECIS = 7;
let sabit: number | null = null;
/** where we are: palette a flows into b; f = 0 … 1 */
export function an(t = Date.now()): { a: number; b: number; f: number } {
  const n = PALETLER.length; if (sabit != null) return { a: sabit % n, b: sabit % n, f: 0 };
  const s = t / 1000, i = Math.floor(s / SURE), f = Math.max(0, (s - i * SURE - (SURE - GECIS)) / GECIS); return { a: i % n, b: (i + 1) % n, f };
}
const ara = (x: number[], y: number[], f: number) => x.map((v, k) => Math.sqrt(v * v * (1 - f) + y[k] * y[k] * f));
const yum = (f: number) => f * f * (3 - 2 * f);

// ── rows for the painter's colour texture ──
const satir = (stops: number[][], W: number, out: Uint8Array, at: number) => { const n = stops.length; for (let x = 0; x < W; x++) { const f = (x / W) * n, i = Math.floor(f), t = f - i, a = stops[i % n], b = stops[(i + 1) % n], u = t * t * (3 - 2 * t); for (let k = 0; k < 3; k++) out[at + x * 4 + k] = a[k] + (b[k] - a[k]) * u; out[at + x * 4 + 3] = 255; } };
const hazir = new Map<number, Uint8Array>(); export const ILK = 36, SATIR = 82, EN = 256;
function doku(i: number) { let d = hazir.get(i); if (!d) { const p: Palet = PALETLER[i]; d = new Uint8Array(EN * SATIR * 4); const o = d; [...p.isik, ...p.boya, ...p.dunya].forEach((s, r) => satir(s, EN, o, r * EN * 4)); hazir.set(i, d); if (hazir.size > 3) hazir.delete(hazir.keys().next().value!); } return d; }
let sonAnahtar = ''; const karma = new Uint8Array(EN * SATIR * 4);
/** the colour rows of this moment, or null when nothing changed since the last call; the new palette runs along every edge like water */
export function satirlar(force = false, t?: number): Uint8Array | null {
  const { a, b, f } = an(t), key = `${a}:${b}:${Math.round(f * 60)}`; if (key === sonAnahtar && !force) return null; sonAnahtar = key;
  const A = doku(a); if (f <= 0) return A; const B = doku(b);
  for (let x = 0; x < EN; x++) { const d = Math.abs((x / EN) * 2 - 1), g = yum(Math.max(0, Math.min(1, f * 1.7 - d * 0.7))), h = 1 - g; for (let r = 0; r < SATIR; r++) { const o = (r * EN + x) * 4; for (let k = 0; k < 3; k++) { const u = A[o + k], v = B[o + k]; karma[o + k] = Math.sqrt(u * u * h + v * v * g); } karma[o + 3] = 255; } }
  return karma;
}
/** eight colours of this moment for the art window */
export function sekiz(): number[] { const { a, b, f } = an(), g = yum(f), P = (k: number) => { const [x, y] = [PALETLER[k].ses[0], PALETLER[k].ses[2]]; return [x[0], x[0], x[1], x[0], x[2], y[0], y[0], y[1]]; }, A = P(a), B = P(b); return Array.from({ length: 8 }, (_, i) => ara(A[i], B[i], g).map((v) => v / 255)).flat(); }

// ── the same palette for words and small parts in CSS ──
// every step makes the whole page work out its styles again: forty of them on the computer (no step can be seen), twelve on the phone
let yazili = '';
function css() {
  const { a, b, f } = an(), n = eni() < 761 ? 12 : 40, g = Math.round(yum(f) * n) / n, key = `${a}:${b}:${g}`; if (key === yazili) return; yazili = key;
  const A = PALETLER[a], B = PALETLER[b], st = document.documentElement.style, set = (n: string, x: number[], y: number[]) => st.setProperty(n, hexOf(g ? ara(x, y, g) : x));
  for (let i = 0; i < 6; i++) set(`--p${i + 1}`, A.canli[i % A.canli.length], B.canli[i % B.canli.length]);
  for (let i = 0; i < 5; i++) { set(`--pi${i + 1}`, A.ink[i], B.ink[i]); set(`--pl${i + 1}`, acik(A.canli[i % A.canli.length], 0.5), acik(B.canli[i % B.canli.length], 0.5)); }
  set('--accent', koyu(A.ink[1].map((v) => v * 1.5), 0.2), koyu(B.ink[1].map((v) => v * 1.5), 0.2)); set('--accent-ink', koyu(A.ink[1], 0.08), koyu(B.ink[1], 0.08));
}
const dinle = new Set<() => void>(); let kurulu = false;
/** called on every step of a change (the painter wakes up with it when it is asleep) */
export function paletDinle(f: () => void) { dinle.add(f); return () => { dinle.delete(f); }; }
export function paletKur() {
  if (kurulu) return; kurulu = true; css();
  const git = () => { if (!document.hidden) { css(); if (an().f > 0) dinle.forEach((f) => f()); } setTimeout(git, an().f > 0 ? 130 : 500); }; git();
  document.addEventListener('visibilitychange', () => { css(); dinle.forEach((f) => f()); });
  if (import.meta.env.DEV) (window as unknown as { suPalet: (i: number | null) => void }).suPalet = (i) => { sabit = i; css(); dinle.forEach((f) => f()); };
}
