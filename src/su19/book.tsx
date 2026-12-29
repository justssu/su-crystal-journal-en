// The notebook itself: where the crystal frame, spine, rings, clasp, ribbon and phone bar stand. Drawn by the engine's "world".
import { eni, boyu } from '../lib/ekran';
import { useEffect, useRef } from 'react';
import { setShapes, setWorld, type WorldShape, type WorldStroke } from './engine';
import { K } from './glsl';
import { ROW, type Renk } from './pal';
import type { Stroke } from './signs';

const isPhone = () => eni() <= 760;
/** all sizes of the notebook; the same numbers become CSS variables, so words and glass always agree */
function bookBox() {
  const W = eni(), H = boyu();
  if (isPhone()) {
    const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0;
    const bar = 74, bx = 10, by = H - bar - 10 - safe, ox = 5, oy = 5 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0), oh = by - 9 - oy;
    const out = { x: ox, y: oy, w: W - 2 * ox, h: oh, r: 28, t: 4 };
    return { phone: true, out, x: ox + 8, y: oy + 7, w: out.w - 27, h: oh - 25, r: 26, t: 8, spine: 0, bar: { x: bx, y: by, w: W - 20, h: bar } };
  }
  const k = W < 1000 ? 0.75 : 1, out = { x: 9, y: 7, w: W - 18, h: H - 7 - (W < 1000 ? 40 : 46), r: W < 1000 ? 28 : 34, t: 5 * k }, x = out.x + 26, y = out.y + 13; const left = W < 1000 ? 194 : W < 1280 ? 222 : 242; // the menu ends well before the wires, at every width
  return { phone: false, out, x, y, w: out.w - 52, h: out.h - 39, r: W < 1000 ? 22 : 28, t: 11, spine: left, bar: null };
}
const rag: { s: Stroke | null; k: string } = { s: null, k: '' };
function ribbon(len: number): Stroke {
  const k = String(len); if (rag.k === k) return rag.s!;
  rag.k = k; rag.s = { p: [[0, 0, 19], [1, len * 0.35, 21], [-2, len * 0.7, 20], [-1, len, 21]], pal: ['gul'], seed: 4, rag: 15, shadow: 0.4, blur: 9, fold: 0.15, fray: 0.2, sat: 1.45 };
  return rag.s;
}
function layBook(renk: Renk) {
  const b = bookBox(), st = document.documentElement.style, set = (k: string, v: number) => st.setProperty(k, `${v}px`);
  set('--bx', b.x); set('--by', b.y); set('--bw', b.w); set('--bh', b.h); set('--br', b.r); set('--sw', b.spine); set('--ringx', b.phone ? 26 : 0);
  document.documentElement.classList.toggle('pbook', b.phone); document.documentElement.classList.toggle('tab', !b.phone && eni() < 1100);
  const O = b.out, sd = (n: number) => (ROW[renk] * 0.618 + n) % 1, s: WorldShape[] = [], strokes: WorldStroke[] = [];
  if (b.phone) {
    // the phone holds one side: the notebook is folded back, its wires go round the edge
    s.push({ k: K.board, x: O.x + 11, y: O.y, w: O.w - 11, h: O.h - 9, r: O.r, row: 1, seed: sd(0.71) }, { k: K.page, x: b.x + 10, y: b.y, w: b.w - 10, h: b.h, r: b.r, row: 1, seed: sd(0) });
    const n = Math.max(9, Math.round((b.h - 60) / 47)), gap = (b.h - 64) / (n - 1);
    for (let i = 0; i < n; i++) s.push({ k: K.ring, x: O.x - 3, y: b.y + 32 + i * gap - 17, w: 42, h: 34, row2: 1 });
    if (b.bar) { s.push({ k: K.dock, x: b.bar.x, y: b.bar.y, w: b.bar.w, h: b.bar.h, r: b.bar.h / 2, seed: sd(0.37) }); st.setProperty('--dy', `${boyu() - b.bar.y - b.bar.h}px`); }
  } else {
    // two boards of coloured glass, a pile of leaves on each, and nothing but the wires between them
    const sx = b.x + b.spine, g = 8, bh = O.h - 10;
    s.push({ k: K.board, x: O.x, y: O.y, w: sx - g + 1 - O.x, h: bh, r: O.r, row: 0, seed: sd(0.71) }, { k: K.board, x: sx + g - 1, y: O.y, w: O.x + O.w - sx - g + 1, h: bh, r: O.r, row: 1, seed: sd(0.71) });
    const len = boyu() - (b.y + b.h) + 34; strokes.push({ s: ribbon(len), x: b.x + b.w * 0.36, y: b.y + b.h - 36 });
    s.push({ k: K.page, x: b.x, y: b.y, w: b.spine - g - 5, h: b.h, r: b.r, row: 0, seed: sd(0) }, { k: K.page, x: sx + g + 5, y: b.y, w: b.w - b.spine - g - 5, h: b.h, r: b.r, row: 1, seed: sd(0.31) });
    const n = Math.max(9, Math.round((b.h - 70) / 52)), gap = (b.h - 74) / (n - 1);
    for (let i = 0; i < n; i++) s.push({ k: K.ring, x: sx - 30, y: b.y + 37 + i * gap - 25, w: 60, h: 50 });
  }
  setShapes(s, strokes);
}
/** the closed-door screen: one notebook standing alone, a painting on its page */
function layOpen() {
  const st = document.documentElement.style, set = (k: string, v: number) => st.setProperty(k, `${Math.round(v)}px`), W = eni(), H = boyu(), ph = W <= 860, w = ph ? Math.min(W - 56, 460, H * 0.42) : Math.min(W * 0.5, H * 0.94), h = ph ? w : H * 0.88, x = ph ? (W - w) / 2 + 8 : W - w - W * 0.045, y = ph ? 60 : H * 0.06;
  set('--ox', x); set('--oy', y); set('--ow', w); set('--oh', h); document.documentElement.classList.toggle('pbook', isPhone());
  const m = ph ? 9 : 14, rw = ph ? 42 : 60, s: WorldShape[] = [{ k: K.board, x: x - m, y: y - m, w: w + 2.6 * m, h: h + 2.6 * m, r: ph ? 30 : 40, row: 1, seed: 0.71 }, { k: K.page, x, y, w, h, r: ph ? 22 : 30, row: 1, seed: 0.3 }], n = Math.max(6, Math.round(h / 52)); for (let i = 0; i < n; i++) s.push({ k: K.ring, x: x - m - rw * 0.42, y: y + 34 + (i * (h - 68)) / (n - 1) - rw * 0.42, w: rw, h: rw * 0.84, row2: 1 });
  setShapes(s, []);
}
/** the closed-door screen lies over the notebook for a while; when it goes, the notebook takes the painter back */
type Yer = { cv: HTMLElement; lay: () => void }; const yerler: Yer[] = [];
function ustteki() { const t = yerler[yerler.length - 1]; setWorld(t?.cv ?? null); t?.lay(); }
export function World({ renk, open }: { renk: Renk; open?: boolean }) {
  const cv = useRef<HTMLDivElement>(null), me = useRef<Yer | null>(null), lay = useRef(() => undefined as void); lay.current = () => (open ? layOpen() : layBook(renk));
  useEffect(() => { const y: Yer = { cv: cv.current!, lay: () => lay.current() }; me.current = y; if (open) yerler.push(y); else yerler.unshift(y); ustteki(); return () => { yerler.splice(yerler.indexOf(y), 1); ustteki(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => { if (yerler[yerler.length - 1] === me.current) lay.current(); }; f(); addEventListener('resize', f);
    // the phone tells its safe edges a moment late: this unseen strip notices when they change
    const ts = [300, 1200].map((t) => setTimeout(f, t)), kenar = document.createElement('i'); kenar.style.cssText = 'position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none;height:calc(env(safe-area-inset-top, 0px) * 3 + env(safe-area-inset-bottom, 0px))'; document.body.append(kenar); const ro = new ResizeObserver(f); ro.observe(kenar);
    return () => { ts.forEach(clearTimeout); ro.disconnect(); kenar.remove(); removeEventListener('resize', f); };
  }, [renk, open]);
  return <div className="world" ref={cv} aria-hidden="true" />;
}
