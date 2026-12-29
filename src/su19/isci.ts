// The page's side of the painter. It looks like a WebGL context, but every call is only written down; at the end of a picture the list goes to the painter's own
// thread (cizici.worker.ts), which paints and sends ONE finished picture back with all the pieces side by side on it. Here they are laid on their canvases.
// So the page never waits for the graphics card: it scrolls, opens and answers at full speed even while the card is busy with something else.
// Everything that has to happen in the order of the painting (a canvas that changes its size, a leaf that comes up) is put in line with `sonra` and `enSon`.
import Cizici from './cizici.worker?worker&inline';
import gloock from './fonts/Gloock-Regular.ttf?url';
import { EL, OP } from './gorev';
import { yaziPx, type YaziHam } from './yaziPx';

type GL = WebGL2RenderingContext;
/** from the hidden canvas (x, y) to a canvas of the page (X, Y), width, height */
export type ParcaYer = [CanvasRenderingContext2D, number, number, number, number, number, number];
export interface Cizer {
  /** the context, or what looks like it */ gl: GL;
  boy(w: number, h: number): void;
  /** the pieces painted since the last time go to their canvases */ tasi(p: ParcaYer[]): void;
  /** `f` runs when everything written down so far lies on the page (at once when nothing is under way) */ sonra(f: () => void): void;
  /** `f` runs together with the pieces of the next `tasi` */ enSon(f: () => void): void;
  /** how many pictures are under way */ yolda(): number;
  harf(h: YaziHam): void; /** this painter has the big words' letters and writes them itself */ yazar: boolean; bak(p: WebGLProgram): void; oku(x: number, y: number, w: number, h: number): Promise<Uint8Array>; kapat(): void;
}
const lay = (src: CanvasImageSource, l: ParcaYer[]) => { for (const [c, X, Y, W, H] of l) c.clearRect(X, Y, W, H); for (const [c, X, Y, W, H, x, y] of l) c.drawImage(src, x, y, W, H, X, Y, W, H); };
const OPN = new Map(OP.map((n, i) => [n, i]));

/** with a thread of its own */
class Uzak implements Cizer {
  gl: GL; yazar = false; private w: Worker; private l: unknown[] = []; private tr: Transferable[] = []; private n = 0; private id = 0;
  private sira: { id: number; p: ParcaYer[]; f: (() => void)[]; t: number }[] = []; private son: (() => void)[] = []; private okunan = new Map<number, (p: Uint8Array) => void>(); private bekci = 0; private bitti = false; /** the first picture is still to come: its programs are being built, which takes long while the card is busy */ private ilk = true;
  constructor(ayar: WebGLContextAttributes, private koptu: (neden: string) => void) {
    this.w = new Cizici(); this.w.onerror = () => this.kop('isci'); this.w.onmessage = (e: MessageEvent<{ hazir?: boolean; koptu?: number; hata?: string; font?: number; okundu?: number; px?: Uint8Array; id?: number; b?: ImageBitmap | null }>) => {
      const m = e.data; if (m.hazir === false) return this.kop('yok'); if (m.koptu) return this.kop('koptu'); if (m.font) { this.yazar = true; return; } if (m.hata) { console.error(`painter: ${m.hata}`); return; }
      if (m.okundu != null) { this.okunan.get(m.okundu)?.(m.px!); this.okunan.delete(m.okundu); return; }
      if (m.id) { this.ilk = false; const q = this.sira.shift(); if (q) { if (m.b) { lay(m.b, q.p); m.b.close(); } for (const f of q.f) f(); } }
    };
    this.w.postMessage({ ac: ayar, id: 0, resim: false, l: [] }); void fetch(gloock).then((r) => r.arrayBuffer()).then((b) => { if (!this.bitti) this.w.postMessage({ font: { ad: 'Gloock', b } }, [b]); }, () => undefined);
    const P = Object.create(WebGL2RenderingContext.prototype) as Record<string, unknown>, tanim = (ad: string, f: (...a: never[]) => unknown) => Object.defineProperty(P, ad, { value: f, configurable: true });
    for (const ad of OP) {
      const op = OPN.get(ad)!, el = EL[ad];
      if (ad.startsWith('create')) tanim(ad, (...a: unknown[]) => { const h = { i: ++this.n }; this.yaz(op, [h.i, ...a]); return h; });
      else tanim(ad, (...a: unknown[]) => { if (el) for (const k of el) { const h = a[k] as { i: number } | null | undefined; if (!h && ad.startsWith('uniform')) return; a[k] = h ? h.i : 0; } for (let k = 0; k < a.length; k++) if (ArrayBuffer.isView(a[k])) { const v = (a[k] as Float32Array).slice(); a[k] = v; if (v.byteLength > 4096) this.tr.push(v.buffer); } this.yaz(op, a); });
    }
    tanim('getUniformLocation', (p: { i: number }, ad: string) => { const h = { i: ++this.n }; this.yaz(OPN.get('getUniformLocation')!, [h.i, p.i, ad]); return h; });
    tanim('texImage2D', (...a: unknown[]) => { if (a.length === 6) { const s = a[5] as HTMLImageElement | HTMLCanvasElement | ImageBitmap, w = 'naturalWidth' in s ? s.naturalWidth : s.width, h = 'naturalHeight' in s ? s.naturalHeight : s.height, c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h)); c.getContext('2d')!.drawImage(s, 0, 0); const b = c.transferToImageBitmap(); a[5] = b; this.tr.push(b); } else if (ArrayBuffer.isView(a[8])) { const v = (a[8] as Uint8Array).slice(); a[8] = v; this.tr.push(v.buffer); } this.yaz(OPN.get('texImage2D')!, a); });
    tanim('isContextLost', () => this.bitti); this.gl = P as unknown as GL;
  }
  private yaz(op: number, a: unknown[]) { this.l.push(op, a.length, ...a); }
  private yolla(resim: boolean, p: ParcaYer[], f: (() => void)[]) {
    if (this.bitti) { f.forEach((q) => q()); return; } const id = resim || f.length ? ++this.id : 0; if (!id && !this.l.length) return;
    this.w.postMessage({ id, resim, l: this.l }, this.tr); this.l = []; this.tr = []; if (id) { this.sira.push({ id, p, f, t: performance.now() }); if (!this.bekci) this.bekci = window.setInterval(() => this.nobet(), 2000); }
  }
  /** nothing came back for a long time although the page is open: the thread is gone (iOS takes the graphics card away in the background) */
  private nobet() { if (!this.sira.length) { clearInterval(this.bekci); this.bekci = 0; return; } const q = this.sira[0]; if (document.hidden) q.t = performance.now(); else if (performance.now() - q.t > (this.ilk ? 45000 : 9000)) this.kop('sessiz'); }
  private kop(neden: string) { if (this.bitti) return; this.kapat(); this.koptu(neden); }
  boy(w: number, h: number) { this.yaz(OPN.get('boy')!, [w, h]); }
  tasi(p: ParcaYer[]) { const f = this.son; this.son = []; if (p.length) this.yolla(true, p, f); else if (f.length) { this.yolla(false, [], []); if (this.sira.length) this.sira[this.sira.length - 1].f.push(...f); else f.forEach((q) => q()); } else this.yolla(false, [], []); }
  sonra(f: () => void) { if (this.sira.length) this.sira[this.sira.length - 1].f.push(f); else f(); }
  enSon(f: () => void) { this.son.push(f); }
  yolda() { return this.sira.length; }
  harf(h: YaziHam) { if (h.al instanceof Uint8Array) this.tr.push(h.al.buffer); this.tr.push(h.buhar.buffer); this.yaz(OPN.get('harf')!, [h]); }
  bak(p: WebGLProgram) { this.yaz(OPN.get('bak')!, [(p as unknown as { i: number }).i]); }
  oku(x: number, y: number, w: number, h: number) { const k = ++this.n; return new Promise<Uint8Array>((r) => { this.okunan.set(k, r); this.yaz(OPN.get('oku')!, [k, x, y, w, h]); this.yolla(false, [], []); }); }
  kapat() { if (this.bitti) return; this.bitti = true; clearInterval(this.bekci); this.w.terminate(); const l = this.sira; this.sira = []; for (const q of l) for (const f of q.f) f(); for (const f of this.son.splice(0)) f(); }
}
/** on the page itself, for a browser that cannot paint in a thread */
class Yakin implements Cizer {
  gl: GL; yazar = false; private son: (() => void)[] = []; private c = document.createElement('canvas');
  constructor(ayar: WebGLContextAttributes, koptu: (neden: string) => void) { this.c.width = this.c.height = 4; const g = this.c.getContext('webgl2', ayar); if (!g) throw new Error('no webgl2'); this.gl = g; this.c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); koptu('koptu'); }); }
  boy(w: number, h: number) { this.c.width = w; this.c.height = h; } tasi(p: ParcaYer[]) { lay(this.c, p); for (const f of this.son.splice(0)) f(); } sonra(f: () => void) { f(); } enSon(f: () => void) { this.son.push(f); } yolda() { return 0; }
  harf(h: YaziHam) { const g = this.gl; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, h.W, h.H, 0, g.RGBA, g.UNSIGNED_BYTE, yaziPx(h)); }
  bak(p: WebGLProgram) { const g = this.gl; if (!g.getProgramParameter(p, g.LINK_STATUS)) console.error(`painter: ${g.getProgramInfoLog(p)}\n${(g.getAttachedShaders(p) ?? []).map((s) => g.getShaderInfoLog(s)).join('\n')}`); }
  async oku(x: number, y: number, w: number, h: number) { const g = this.gl, px = new Uint8Array(w * h * 4); g.readPixels(x, y, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return px; } kapat() { /* the page keeps it */ }
}
let yakin = 0;
/** a painter; null = this browser cannot paint at all. `koptu` = it is gone, ask for a new one */
export function cizerAc(ayar: WebGLContextAttributes, koptu: () => void): Cizer | null {
  if (yakin < 2 && typeof Worker === 'function' && typeof OffscreenCanvas === 'function') try { return new Uzak(ayar, (n) => { if (n === 'yok' || n === 'isci') yakin = 2; else if (n === 'sessiz') yakin++; koptu(); }); } catch { /* then here */ }
  try { return new Yakin(ayar, koptu); } catch { return null; }
}
/** the names of everything a shader can be told, read from its own words */
export function adlar(...kaynak: string[]) { const s = new Set<string>(); for (const k of kaynak) for (const m of k.matchAll(/uniform\s+(?:(?:low|medium|high)p\s+)?\w+\s+([^;]+);/g)) for (const a of m[1].split(',')) s.add(a.trim().replace(/\[.*$/, '')); return [...s]; }
