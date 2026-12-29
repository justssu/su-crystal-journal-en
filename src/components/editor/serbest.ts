// Free places on a page. Every text or picture can be taken out of the lines and laid anywhere; the lines flow round it, so nothing ever lies on anything else.
// A place is kept as { k: which box, x, y, w } in thousandths of the page's width: it looks the same on every screen, and the drawings of the page use the same measure.
import type { PageBlock } from '../../lib/types';

export const BIRIM = 1000;
export interface Kutu { k: string; x: number; y: number; w: number; h: number }
/** how a place that was chosen on a paper of width `p` looks on one of width `W`. Letters do not shrink with the paper: on a much narrower one (the phone)
    the box therefore goes in between the lines (`dar`), on a much wider one it keeps its distance to the lines */
export function gor<T extends { x: number; y: number; w?: number; p?: number }>(at: T, W: number): T & { dar?: boolean } {
  const r = at.p ? W / at.p : 1; if (r >= 0.72 && r <= 1.4) return at;
  return { ...at, y: at.y / r, ...(at.w ? { w: Math.min(BIRIM, at.w / r) } : {}), dar: r < 0.72 };
}
const degiyor = (a: Kutu, b: Kutu, g: number) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;

/** where each box really lies: inside the page, and below any box it would lie on. `once` (the one in her hand) keeps its place, the others make way */
export function yerlestir(kutular: Kutu[], W: number, once?: string, g = 8): Kutu[] {
  const kondu: Kutu[] = [];
  for (const q of [...kutular].sort((a, b) => (a.k === once ? -1 : b.k === once ? 1 : a.y - b.y || a.x - b.x))) {
    const b = { ...q, x: Math.max(0, Math.min(q.x, W - q.w)), y: Math.max(0, q.y) };
    for (let n = 0; n < 200; n++) { const c = kondu.filter((o) => degiyor(b, o, g)); if (!c.length) break; b.y = Math.min(...c.map((o) => o.y + o.h)) + g; }
    kondu.push(b);
  }
  return kondu;
}

/** the lines of the page between the boxes: narrower beside a box when enough width is left, otherwise below it. `olc` tells how high line i is at a width */
export function akit(n: number, W: number, kutular: Kutu[], olc: (i: number, w: number) => number, ara = 2, g = 10): { y: number; w: number; h: number; it: number }[] {
  const enAz = Math.min(W, Math.max(200, W * 0.4)), out: { y: number; w: number; h: number; it: number }[] = []; let son = -ara;
  for (let i = 0; i < n; i++) {
    let y = son + ara, w = W, h = olc(i, w); const bas = y;
    for (let k = 0; k < 60; k++) {
      const c = kutular.filter((b) => b.x < w + g && b.y < y + h + g && b.y + b.h + g > y); if (!c.length) break;
      const yan = Math.min(...c.map((b) => b.x)) - g;
      if (yan >= enAz && yan < w) w = yan; else { y = Math.min(...c.filter((b) => b.x - g < enAz || b.x - g >= w).map((b) => b.y + b.h)) + g; w = W; }
      h = olc(i, w);
    }
    out.push({ y, w, h, it: y - bas }); son = y + h;
  }
  return out;
}

export const kutuNo = (b: PageBlock | undefined) => b?.content.at?.k ?? '';
/** what a new line inherits from the line it was made from: its column or its free box */
export const yeriniAl = (b: PageBlock | undefined) => ({ row: b?.content.row, col: b?.content.col, at: b?.content.at });
/** the lines of the page, and the free boxes with their lines */
export function ayir(list: PageBlock[]) {
  const akis: PageBlock[] = [], m = new Map<string, PageBlock[]>();
  for (const b of list) { const k = kutuNo(b); if (!k) akis.push(b); else { const l = m.get(k); if (l) l.push(b); else m.set(k, [b]); } }
  return { akis, kutular: [...m.entries()] };
}
/** a line with everything folded or indented under it: they always travel together */
export function ailesi(list: PageBlock[], id: string): PageBlock[] {
  const i = list.findIndex((b) => b.id === id); if (i < 0) return []; const b = list[i]; if (b.type !== 'toggle') return [b];
  const out = [b]; for (let j = i + 1; j < list.length && kutuNo(list[j]) === kutuNo(b) && (list[j].content.indent ?? 0) > (b.content.indent ?? 0); j++) out.push(list[j]); return out;
}
