// A pile of three canvases that together show ONE moving picture. Painting glass at the full sharpness of the screen is dear, and a page that sleeps in
// battery-saving mode gets only 30 pictures a second whatever we do. So the painter makes a whole, sharp picture a few times a second on the canvas that
// lies unseen, and the screen itself (the compositor, which never waits for the page and never slows down) melts one into the next. The liquid therefore
// flows as smoothly as the screen can show it, and costs less than painting it half as sharp and twice as often.
/** a rectangle in the measure of the layer: left, top, right, bottom */
export type Kutu = [number, number, number, number];
/** one leaf of the pile: its canvas, its size and place, which rows are painted, for which moment (`k`) and where it stood on the screen then (`x`, `y`) */
export type Yaprak<K> = { cv: HTMLCanvasElement; c2: CanvasRenderingContext2D; w: number; h: number; s: number; /** its size in dots */ W: number; H: number; top: number; a: number; b: number; k: K | null; x: number; y: number; kir: Kutu[]; an: Animation | null };
const alan = (r: Kutu) => (r[2] - r[0]) * (r[3] - r[1]), birlik = (a: Kutu, b: Kutu): Kutu => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
/** places that must be painted anew: a few small ones, never one large one round things that lie far apart */
export function kirEkle(l: Kutu[], r: Kutu) {
  for (let i = 0; i < l.length; i++) { const u = birlik(l[i], r); if (alan(u) <= (alan(l[i]) + alan(r)) * 1.25) { l.splice(i, 1); kirEkle(l, u); return; } }
  if (l.length < 5) { l.push(r); return; }
  let n = 0, en = Infinity; l.forEach((q, i) => { const d = alan(birlik(q, r)) - alan(q); if (d < en) { en = d; n = i; } }); l[n] = birlik(l[n], r);
}
/** when things may happen on the page: in line with the pictures that are still under way in the painter's thread (isci.ts) */
export type Sira = { sonra(f: () => void): void; enSon(f: () => void): void };
const hemen: Sira = { sonra: (f) => f(), enSon: (f) => f() };
/** What is written here at once (`on`, `k`, `a`, `b` …) is what WILL be on the page; the canvases themselves follow in the order of the painting. */
export class Uclu<K> {
  l: Yaprak<K>[] = []; on = 0; eski = -1; son = 0; private z = 1;
  /** opak = nothing shines through this picture, so the new one simply comes up over the old one */
  constructor(readonly kap: HTMLElement, ilk: HTMLCanvasElement | null, readonly opak = false, private sira: () => Sira = () => hemen) { this.ekle(ilk); this.l[0].cv.style.opacity = '1'; }
  private ekle(cv = document.createElement('canvas') as HTMLCanvasElement | null) {
    const c = cv ?? document.createElement('canvas'); if (c.parentElement !== this.kap) this.kap.append(c); c.style.opacity = '0'; if (this.l.length) c.setAttribute('data-yedek', '');
    const y: Yaprak<K> = { cv: c, c2: c.getContext('2d')!, w: 0, h: 0, s: 0, W: c.width, H: c.height, top: 0, a: 0, b: 0, k: null, x: 0, y: 0, kir: [], an: null }; this.l.push(y); return y;
  }
  /** `f` runs together with what is painted next */
  enSon(f: () => void) { this.sira().enSon(f); }
  get ust() { return this.l[this.on]; }
  /** the leaf that lies in front on the page this very moment */
  get gorunur() { return this.l.find((q) => !q.cv.hasAttribute('data-yedek')) ?? this.ust; }
  gecer(now: number) { return this.eski >= 0 && now < this.son; }
  /** the leaves that can be seen now */
  gorunen(now: number) { return this.gecer(now) ? [this.l[this.eski], this.ust] : [this.ust]; }
  /** a leaf nobody sees */
  bos(now: number): number { const f = this.gecer(now); for (let i = 0; i < 3; i++) { if (i >= this.l.length) this.ekle(); if (i !== this.on && !(f && i === this.eski)) return i; } return -1; }
  olc(y: Yaprak<K>, w: number, h: number, s: number) {
    const W = Math.round(w * s), H = Math.round(h * s); if (y.W !== W || y.H !== H) { y.W = W; y.H = H; y.k = null; this.sira().sonra(() => { if (y.cv.width !== W || y.cv.height !== H) { y.cv.width = W; y.cv.height = H; } y.cv.style.width = `${W / s}px`; y.cv.style.height = `${H / s}px`; }); }
    else if (y.s !== s) this.sira().sonra(() => { y.cv.style.width = `${W / s}px`; y.cv.style.height = `${H / s}px`; }); y.w = w; y.h = h; y.s = s;
  }
  /** its place; it is taken when the leaf comes up */
  yer(y: Yaprak<K>, top: number) { y.top = top; }
  /** leaf `i` comes up within `ms` (0 = at once) */
  gec(i: number, ms: number, now: number) {
    if (i === this.on) return; const o = this.ust, y = this.l[i], top = y.top; this.eski = ms > 0 ? this.on : -1; this.on = i; this.son = ms > 0 ? now + ms + 24 : 0;
    this.sira().enSon(() => {
      const yol = `translate3d(0,${top}px,0)`; if (y.cv.style.transform !== yol) y.cv.style.transform = yol;
      this.l.forEach((q) => { q.an?.cancel(); q.an = null; if (q !== o && q !== y) q.cv.style.opacity = '0'; });
      y.cv.removeAttribute('data-yedek'); o.cv.setAttribute('data-yedek', ''); y.cv.style.opacity = '1'; o.cv.style.opacity = '0'; if (this.opak) y.cv.style.zIndex = String(++this.z); if (ms <= 0 || typeof y.cv.animate !== 'function') return;
      const t = document.timeline.currentTime; y.an = y.cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms }); o.an = o.cv.animate(this.opak ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: ms }); if (t != null) { y.an.startTime = t; o.an.startTime = t; }
    });
  }
  /** whatever is still melting is finished now */
  bitir() { if (this.eski < 0) return; this.eski = -1; this.son = 0; this.sira().enSon(() => this.l.forEach((q) => { q.an?.cancel(); q.an = null; })); }
  /** nothing to show: the memory goes back */
  bosalt() { this.bitir(); this.l.forEach((q) => { if (q.W) { q.W = q.H = 0; this.sira().sonra(() => { q.cv.width = 0; q.cv.height = 0; }); } q.k = null; q.w = 0; q.kir = []; }); }
}
