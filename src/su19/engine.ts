// Su19 live painter. ONE hidden WebGL2 context, in a thread of its own (isci.ts: nothing here ever waits for the graphics card), draws glass, chrome and running paint; the result is copied into plain 2D canvases
// (always piles of three, see uclu.ts: the screen itself melts one moment of the liquid into the next):
//  · the "world": the owner's picture, the notebook frame, spine, rings, ribbon (fixed behind everything)
//  · one layer inside every scrolling area, so boxes move WITH their words when the page is scrolled (never a frame behind).
// What to draw comes from the page itself: materials.ts says which element is which material.
import { eni, boyu } from '../lib/ekran';
import { quadFS, QUAD_VS, STROKE_FS, STROKE_VS, TRI_VS, GROUND_FS, BLUR_FS, CRISP_FS, CAUSTIC_FS, YAZI_FS, YAZI_VS, K } from './glsl';
import { DERIN, PAY, yaziKey, yaziKur } from './yazi';
import { DEEP, KOYU, PAL, ROW, type Renk } from './pal';
import type { Stroke } from './signs';
import { materialOf, MATERIALS, NAMED, POPS, type Mat } from './materials';
import { siyah } from './ground';
import { AKIS_FS, ZEMIN_FS, aracSaat, zeminAn, zeminOf } from './zemin';
import { EN, ILK, SATIR, an, paletDinle, paletKur, satirlar } from './palet';
import { Uclu, kirEkle, type Kutu, type Sira, type Yaprak } from './uclu';
import { adlar, cizerAc, type Cizer, type ParcaYer } from './isci';
import { perdeKaldir, perdeSakla, perdeVar } from './perde';
/** rows 36-71: light of the palette of this moment, 72-107: its deep paint, 108-117: its liquid paint */
const SES = 36;

type GL = WebGL2RenderingContext;
export type PaintSpec = { strokes: Stroke[]; w: number; h: number; fit?: 'contain' | 'cover' | 'fill'; grow?: boolean; sway?: number; clip?: number };
/** elements that carry their own painting (see Paint.tsx) */
export const paintings = new WeakMap<Element, PaintSpec>();

type Item = { el: HTMLElement; m: Mat; x: number; y: number; w: number; h: number; r: number; /** its corner has to be read again (what was read before stays until then: a thing is never painted with corners that are not known) */ oku?: boolean; clip: Element | null; v: number; tv: number; hov: number; seed: number; row: number; born: number; on: boolean; st: number; st2?: number; b?: Bas; eski?: { m: Mat; row: number; v: number; t: number; x: number; y: number }; ciz?: number; /** its material, words or painting changed since it was painted */ yeni?: boolean; soz?: string; don?: number };
/** a touch on one thing: where (from its middle), how deep it is pressed (a spring), and seconds since it was let go (-1 = still held) */
type Bas = { x: number; y: number; p: number; hiz: number; hedef: number; t: number; g: number };
type Fx = { k: number; x: number; y: number; w: number; h: number; r: number; row: number; seed: number; b: Bas; clip: Element | null; el: HTMLElement | null };
type Cv = HTMLCanvasElement;
/** one moment of the liquid: its picture (one of four textures), and the time on the liquid's clock. Everything painted for the same moment fits together without a seam */
type Anahtar = { z: number; n: number; T: number; pal: string };
type Layer = { y: Uclu<Anahtar>; root: HTMLElement; scroller: HTMLElement | null; items: Item[]; map: Map<Element, Item>; scan: boolean; measure: boolean; margin: number; mo: MutationObserver; ro: ResizeObserver; clips: Map<Element, number[]>; /** touched things that have no glass of their own, and drops that burst: they live a moment by themselves */ fx: Fx[]; seen: number; vel: number; /** all of it must be painted anew; `sur` = something in it is moving by itself; `gor` = the rows that can be seen */ kirli: boolean; /** sharpness of a first sketch, 0 = the full one (`acilis`) */ tas: number; sur: boolean; gor: [number, number]; sol: number; ust: number };
export type WorldShape = { k: number; x: number; y: number; w: number; h: number; r?: number; row?: number; row2?: number; v?: number; seed?: number; st?: number };
export type WorldStroke = { s: Stroke; x: number; y: number; k?: number };

const arac = () => document.documentElement.classList.contains('arac');
let egim = [0, 0], egimH = [0, 0], saydam = 0;
/** desktop tools: the glass leans a little towards the pointer (-1 … 1), and whether the picture behind it is known (if not, the glass is simply see-through) */
export function setEgim(x: number, y: number) { egimH = [x, y]; uyan(); }
export function setSaydam(v: boolean) { saydam = v ? 1 : 0; kick(); }
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const calm = () => !!mq?.matches || document.documentElement.classList.contains('simple');
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

let gl: GL | null = null, ci: Cizer | null = null, dead = false; const SIRA: Sira = { sonra: (f) => { if (ci) { if (sirada.length) tasi(); ci.sonra(f); } else f(); }, enSon: (f) => { if (ci) ci.enSon(f); else f(); } }, sirala = () => SIRA;
/** boxes and buttons, the notebook itself, the traced glass of the desktop tools: 0, 1, 2 */
const quadPs: WebGLProgram[] = [], quadUs: Record<string, WebGLUniformLocation | null>[] = [], TUR = ['PAGE', 'BOOK', 'BLOK'] as const;
const turOf = (k: number) => (k === K.blok ? 2 : k === K.page || k === K.board ? 1 : 0);
let strokeP: WebGLProgram, groundP: WebGLProgram, blurP: WebGLProgram, crispP: WebGLProgram, zemP: WebGLProgram, akP: WebGLProgram, yzP: WebGLProgram;
type U = Record<string, WebGLUniformLocation | null>;
let strokeU: U = {}, groundU: U = {}, blurU: U = {}, crispU: U = {}, zemU: U = {}, akU: U = {}, yzU: U = {};
let qbuf: WebGLBuffer, ibuf: WebGLBuffer, tbuf: WebGLBuffer, qvao: WebGLVertexArrayObject, tvao: WebGLVertexArrayObject;
let rampT: WebGLTexture, cauT: WebGLTexture, zemler: { t: WebGLTexture; f: WebGLFramebuffer; n: number }[] = [], suT: WebGLTexture[] = [], suF: WebGLFramebuffer[] = [], suW = 0, suH = 0, suI = 0, suAt = 0, zemW = 0, zemH = 0, bgT: WebGLTexture | null = null, pageT: WebGLTexture | null = null;
let img = [1, 1, 0, 0], bgW = 16, bgH = 10;
let world: Uclu<Anahtar> | null = null;
let shapes: WorldShape[] = [], wstrokes: WorldStroke[] = [], worldDirty = true;
const layers = new Set<Layer>();
let time = 0, last = 0, raf = 0, hotUntil = 0, dark = 0, frame = 0, scrolledAt = 0;
/** the moment that is being painted (time on the liquid's clock) */
let uT = 0;
const stats = { ms: 0, fps: 60, q: 1, items: 0, strokes: 0, defter: 0, kat: 0, sivi: 0, neden: '' }; if (import.meta.env.DEV) (window as unknown as { suStat: typeof stats }).suStat = stats;
const centre = [eni() / 2, boyu() / 2];

function prog(vs: string, fs: string) {
  const g = gl!, p = g.createProgram()!; (vs === STROKE_VS ? ['p', 'a'] : vs === QUAD_VS ? ['q', 'aBox', 'aP', 'aClip', 'aQ', 'aT', 'aM'] : ['q']).forEach((n, i) => g.bindAttribLocation(p, i, n)); // the programs share one set of numbers
  for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as const) { const h = g.createShader(t)!; g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); }
  g.linkProgram(p); adi.set(p, adlar(vs, fs));
  return p;
}
const adi = new WeakMap<WebGLProgram, string[]>();
/** where its settings are found; a program that will not build says so in the console */
function checked(p: WebGLProgram) { const g = gl!; ci!.bak(p); const u: Record<string, WebGLUniformLocation | null> = {}; for (const n of adi.get(p)!) u[n] = g.getUniformLocation(p, n); return u; }

function tex(repeat: boolean, mip = false) {
  const g = gl!, t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  const w = repeat ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w);
  return t;
}
function ramps() {
  const g = gl!, W = EN, H = ILK + SATIR, d = new Uint8Array(W * H * 4);
  const put = (row: number, stops: string[], loop: boolean) => {
    const c = stops.map(hex), n = c.length;
    for (let x = 0; x < W; x++) { const f = (x / (loop ? W : W - 1)) * (loop ? n : n - 1), i = Math.min(Math.floor(f), n - 1), t = f - i, a = c[i], b = c[loop ? (i + 1) % n : Math.min(i + 1, n - 1)]; for (let k = 0; k < 3; k++) d[(row * W + x) * 4 + k] = a[k] + (b[k] - a[k]) * t; d[(row * W + x) * 4 + 3] = 255; }
  };
  put(0, ['#ff7a62', '#ffb63e', '#7fe36a', '#34dcb4', '#3fb0ff', '#7f7dff', '#c070ff', '#ff77b4'], true);
  put(1, ['#ffd9c9', '#fff0c4', '#d6f7cc', '#c6f4ea', '#cbe6ff', '#dcdcff', '#efd9ff', '#ffd8e8'], true);
  put(2, ['#f4f6fb', '#dfe4ee', '#ffffff', '#cfd6e4', '#eef1f7'], true);
  put(3, ['#ff5f7a', '#ffb347', '#ffe66a', '#5fe6a4', '#4fc8ff', '#8f7dff', '#e27bff'], true);
  (Object.keys(ROW) as Renk[]).forEach((k) => { put(ROW[k], PAL[k], false); put(ROW[k] + DEEP, KOYU[k], false); });
  d.set(satirlar(true)!, ILK * W * 4);
  rampT = tex(true); g.bindTexture(g.TEXTURE_2D, rampT);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, d);
}
/** the palette clock moved on: its colours flow into the painter's texture, together with the next moment of the liquid */
function renkler(t?: number) { const d = satirlar(false, t); if (!d) return; const g = gl!; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, rampT); g.texSubImage2D(g.TEXTURE_2D, 0, 0, ILK, EN, SATIR, g.RGBA, g.UNSIGNED_BYTE, d); }
/** a paint name as a place in the palette of this moment; strokes marked `sabit` keep their own colour (categories, her own ink) */
const AD = ['atolye', 'is', 'beden', 'insan', 'ev', 'ogren', 'gul', 'krom', 'gece'], yer = (r: string) => 36 + ((Math.max(0, AD.indexOf(r)) * 4) % 32);
function tri(p: WebGLProgram) { const g = gl!; g.useProgram(p); g.bindVertexArray(tvao); g.drawArrays(g.TRIANGLES, 0, 3); }
function toTex(p: WebGLProgram, w: number, h: number, t: WebGLTexture, set: () => void) {
  const g = gl!, f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
  g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
  g.viewport(0, 0, w, h); g.disable(g.BLEND); g.disable(g.SCISSOR_TEST); g.useProgram(p); set(); tri(p); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(f);
}

/** half the page in the measure of the liquid: a surface of the same size on every screen */
const suR = (): [number, number] => { const a = Math.sqrt(arac() ? screen.width / Math.max(1, screen.height) : eni() / boyu()), n = arac() ? 1.05 : 0.625; return [n * a, n / a]; };
/** a desktop tool is a window on the one picture that lies behind all of them: which part of the screen it covers */
let pencerem = [0, 0, 1, 1]; /** for a painter of its own in a desktop tool (src/mac/ray): where the window lies on the screen, and how large the picture of the liquid is */ export const suYeri = () => ({ yer: pencerem, R: suR() }); export function setYerim(x: number, y: number, w: number, h: number) { pencerem = [x, y, w, h]; kick(); }
const suYer = (x: number, y: number): [number, number] => { const R = suR(), p = pencerem; return [(p[0] + (x / eni()) * p[2] - 0.5) * 2 * R[0], (p[1] + (y / boyu()) * p[3] - 0.5) * 2 * R[1]]; };
// ── what a hand does to the liquid: it pushes it aside where it passes, and a click sends a slow wave through it ──
type Dalga = { x: number; y: number; t: number; g: number }; const dalgalar: Dalga[] = [], itis: number[][] = []; let sonEl: { x: number; y: number; t: number } | null = null;
export function dalga(x: number, y: number, g = 1) { if (calm() || yak) return; if (dalgalar.length > 7) dalgalar.shift(); dalgalar.push({ x, y, t: time, g }); if (is && !is.bitti && !frozen) is = null; /* the moment under way knows nothing of it yet */ kick(); }
function el(x: number, y: number, now: number) {
  const o = sonEl; sonEl = { x, y, t: now }; if (!o || now - o.t > 120 || calm() || !dark) return; const dt = Math.max(8, now - o.t) / 1000, a = suYer(o.x, o.y), b = suYer(x, y), v = [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt], n = Math.hypot(v[0], v[1]); if (n < 0.02) return;
  const k = (Math.min(n, 1.6) / n) * 0.16; if (itis.length > 3) { const s = itis[3]; s[0] = b[0]; s[1] = b[1]; s[2] += v[0] * k; s[3] += v[1] * k; } else itis.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, v[0] * k, v[1] * k]);
}
const dalV = new Float32Array(32);
/** the waves that are still under way, for the painter: place, age, strength */
function dalgaV(u: U, su: boolean) { while (dalgalar.length && time - dalgalar[0].t > 3.4) dalgalar.shift(); const S = eni() / (2 * suR()[0]), n = su || !dark ? dalgalar.length : 0; // on the liquid they are part of it; over a wallpaper the glass itself bends the picture
  dalgalar.forEach((d, i) => { const t = Math.max(0, uT - d.t), p = su ? suYer(d.x, d.y) : [d.x, d.y]; dalV.set(su ? [p[0], p[1], t, d.g] : [p[0], p[1], t * (0.36 - 0.026 * t) * S, 34 * d.g * Math.exp(-t * 0.8) * Math.min(1, t * 5)], i * 4); }); gl!.uniform1i(u.uDn, n); if (n) gl!.uniform4fv(u.uDal, dalV); }
/** the stream itself: a small picture of where every colour has been carried to, made anew from the one before */
function akis(dt: number) {
  const g = gl!, R = suR(), k = (phone() ? 112 : 160) / Math.max(eni(), boyu()), W = Math.max(8, Math.round(eni() * k)), H = Math.max(8, Math.round(boyu() * k)); let n = 1;
  if (W !== suW || H !== suH) {
    suT.forEach((t) => g.deleteTexture(t)); suF.forEach((f) => g.deleteFramebuffer(f)); suT = []; suF = []; suW = W; suH = H; suI = 0;
    for (let i = 0; i < 2; i++) { const t = tex(false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, W, H, 0, g.RGBA, g.HALF_FLOAT, null); const f = g.createFramebuffer()!; g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); suT.push(t); suF.push(f); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }
    n = 90; dt = 0.1; // it has already been flowing for a while when the page opens
  } else if (dt > 0.055) { n = Math.ceil(dt / 0.055); dt /= n; } // one long step would tear the stream: many small ones
  if (dt <= 0) return; g.disable(g.BLEND); g.disable(g.SCISSOR_TEST); g.useProgram(akP); g.viewport(0, 0, W, H); g.uniform1i(akU.uSu, 0); g.uniform2f(akU.uSize, W, H); g.uniform2f(akU.uR, R[0], R[1]); g.uniform1f(akU.uDt, dt);
  const it = new Float32Array(16); itis.splice(0).forEach((v, i) => it.set(v, i * 4)); g.uniform4fv(akU.uIt, it);
  for (let i = 0; i < n; i++) { g.uniform1f(akU.uT, uT - (n - 1 - i) * dt); g.bindTexture(g.TEXTURE_2D, suT[suI]); suI ^= 1; g.bindFramebuffer(g.FRAMEBUFFER, suF[suI]); tri(akP); }
}
/** the liquid under the leaves (zemin.ts) at the moment `T`, as it will look `ms` from now: smaller than the page, for it has no hard edge anywhere */
let anN = 0;
function zemin(T: number, ms = 0): Anahtar {
  stats.sivi++; const n = ++anN, z = n % 4, gec = Date.now() + ms, p = an(gec), k: Anahtar = { z, n, T, pal: palAd(p) }; uT = T; renkler(gec);
  const g = gl!, w = eni(), h = boyu(), o = (arac() ? 200 : phone() ? 560 : 840) / Math.max(w, h), W = Math.max(8, Math.round(w * o)), H = Math.max(8, Math.round(h * o)); zemler[z].n = n; if (!dark) return k;
  g.activeTexture(g.TEXTURE0);
  if (W !== zemW || H !== zemH) { zemW = W; zemH = H; for (const q of zemler) { g.bindTexture(g.TEXTURE_2D, q.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB10_A2, W, H, 0, g.RGBA, g.UNSIGNED_INT_2_10_10_10_REV, null); g.bindFramebuffer(g.FRAMEBUFFER, q.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, q.t, 0); } } // ten bits: a wide gradient shows no steps
  if (!arac()) { akis(Math.min(1.6, T - suAt)); suAt = T; }
  g.bindFramebuffer(g.FRAMEBUFFER, zemler[z].f);
  const y = zeminAn(gec), R = suR(); g.bindTexture(g.TEXTURE_2D, rampT); g.viewport(0, 0, W, H); g.disable(g.BLEND); g.disable(g.SCISSOR_TEST); g.useProgram(zemP);
  if (!arac()) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, suT[suI]); g.activeTexture(g.TEXTURE0); } g.uniform1i(zemU.uSu, 1); g.uniform2f(zemU.uR, R[0], R[1]); dalgaV(zemU, true);
  g.uniform2f(zemU.uSize, W, H); g.uniform1f(zemU.uT, arac() ? aracSaat(gec) : T); g.uniform4fv(zemU.uYer, pencerem); g.uniform1f(zemU.uF, y.f); g.uniform1f(zemU.uKomp, arac() ? 0 : 1); g.uniform3fv(zemU.uA, y.A); g.uniform3fv(zemU.uB, y.B); g.uniform2f(zemU.uNo, y.no[0], y.no[1]);
  tri(zemP); g.bindFramebuffer(g.FRAMEBUFFER, null); return k;
}
const palAd = (p: { a: number; b: number; f: number }) => `${p.a}:${p.b}:${Math.round(p.f * 60)}`;
/** the moment that is on the screen (or coming up on it) */
let simdiki: Anahtar | null = null; const anahtar = () => (simdiki ??= zemin(time));

/** the painter's canvas is gone (iOS takes it away from an app that lies in the background): a new one, and everything anew, as soon as the page can be seen */
let kayiplar = 0;
function kayip() { ci = null; gl = null; is = null; geo.clear(); harf.clear(); bgT = pageT = null; suT = []; suF = []; suW = 0; /* they belonged to the lost painter: handing them to the new one broke every picture after it */ if (++kayiplar > 12) { dead = true; perdeKaldir(true); return; } const git = () => { if (document.hidden) { document.addEventListener('visibilitychange', git, { once: true }); return; } if (gl) return; if (init()) { hepsiYeni(); kick(); } }; setTimeout(git, 60); }
function init(): boolean {
  if (gl) return true; if (dead) return false;
  ci = cizerAc({ alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, kayip);
  if (!ci) { dead = true; perdeKaldir(true); return false; } gl = ci.gl; GW = GH = 0; sirada = []; yx = yy = yh = 0;
  try {
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float');
    quadPs.length = quadUs.length = 0; TUR.forEach((t, i) => { if (arac() ? i !== 1 : i !== 2) quadPs[i] = prog(QUAD_VS, quadFS(t)); }); strokeP = prog(STROKE_VS, STROKE_FS); groundP = prog(TRI_VS, GROUND_FS); blurP = prog(TRI_VS, BLUR_FS); crispP = prog(TRI_VS, CRISP_FS); zemP = prog(TRI_VS, ZEMIN_FS); akP = prog(TRI_VS, AKIS_FS); yzP = prog(YAZI_VS, YAZI_FS);
    const cauP = prog(TRI_VS, CAUSTIC_FS);
    quadPs.forEach((p, i) => { quadUs[i] = checked(p); }); strokeU = checked(strokeP); groundU = checked(groundP); blurU = checked(blurP); crispU = checked(crispP); zemU = checked(zemP); akU = checked(akP); yzU = checked(yzP);
    const cu = checked(cauP), g = gl;
    tbuf = g.createBuffer()!; tvao = g.createVertexArray()!; g.bindVertexArray(tvao); g.bindBuffer(g.ARRAY_BUFFER, tbuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    qbuf = g.createBuffer()!; ibuf = g.createBuffer()!; qvao = g.createVertexArray()!; g.bindVertexArray(qvao);
    g.bindBuffer(g.ARRAY_BUFFER, qbuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ARRAY_BUFFER, ibuf);
    for (let i = 0; i < 6; i++) { g.enableVertexAttribArray(i + 1); g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, 96, i * 16); g.vertexAttribDivisor(i + 1, 1); }
    g.bindVertexArray(null);
    ramps();
    const S = eni() < 760 ? 512 : 1024; cauT = tex(true, true); toTex(cauP, S, S, cauT, () => g.uniform2f(cu.uSize, S, S)); g.bindTexture(g.TEXTURE_2D, cauT); g.generateMipmap(g.TEXTURE_2D);
    zemler = [0, 1, 2, 3].map(() => { const t = tex(true); for (const d of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, d, g.MIRRORED_REPEAT); return { t, f: g.createFramebuffer()!, n: 0 }; }); zemW = 0; suW = 0; simdiki = null; is = null; 
    setGround(groundSrc);
  } catch (e) { console.error(e); gl = null; dead = true; perdeKaldir(true); return false; }
  return true;
}

// ── the picture behind the notebook ──────────────────────────────────
type Src = HTMLImageElement | HTMLCanvasElement | ImageBitmap;
let groundSrc: Src | null = null, isDark = false, sade = false;
/** the same picture by night: almost black, its colours only a glow */
function night(src: Src): Src { if ('dataset' in src && src.dataset.duz) return src; const w = 'naturalWidth' in src ? src.naturalWidth : src.width, h = 'naturalHeight' in src ? src.naturalHeight : src.height, c = document.createElement('canvas'), k = Math.min(1, 2560 / Math.max(1, w)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d')!; x.drawImage(src, 0, 0, c.width, c.height); x.fillStyle = 'rgba(9,8,15,.9)'; x.fillRect(0, 0, c.width, c.height); return c; }
/** her wallpaper as a small JPEG (base64), for the glass of the phone widgets; again whenever another one is chosen */
export function groundJpeg(f: (b: string) => void) { let t = 0; const git = () => { clearTimeout(t); t = window.setTimeout(() => { if (!groundSrc) return; try { const s = groundSrc, w = 'naturalWidth' in s ? s.naturalWidth : s.width, h = 'naturalHeight' in s ? s.naturalHeight : s.height, k = Math.min(1, 1500 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k)); c.getContext('2d')!.drawImage(s, 0, 0, c.width, c.height); f(c.toDataURL('image/jpeg', 0.9).split(',')[1]); } catch { /* a picture from elsewhere that may not be copied */ } }, 5000); }; groundSet.add(git); git(); return () => { clearTimeout(t); groundSet.delete(git); }; }
const groundSet = new Set<() => void>();
export function setGround(src0: Src | null) {
  if (src0 !== groundSrc) groundSet.forEach((f) => f());
  groundSrc = src0; sade = !!src0 && siyah(); if (!gl || !src0) return; const g = gl, src = isDark ? night(src0) : src0;
  bgW = 'naturalWidth' in src ? src.naturalWidth : src.width; bgH = 'naturalHeight' in src ? src.naturalHeight : src.height;
  if (bgT) g.deleteTexture(bgT); bgT = tex(false, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
  if (!isDark && phone() && Math.max(bgW, bgH) <= 4096) { const raw = bgT; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); bgT = tex(false, true); g.activeTexture(g.TEXTURE0); toTex(crispP, bgW, bgH, bgT, () => { g.bindTexture(g.TEXTURE_2D, raw); g.uniform1i(crispU.uBg, 0); g.uniform2f(crispU.uSize, bgW, bgH); }); g.deleteTexture(raw); g.bindTexture(g.TEXTURE_2D, bgT); }
  g.generateMipmap(g.TEXTURE_2D);
  if (pageT) g.deleteTexture(pageT);
  // what the page glass shows: the same picture, softened and lit from behind
  const w = 384, h = Math.max(8, Math.round((w * bgH) / bgW)), t1 = tex(false); pageT = tex(false);
  const lod = Math.max(0, Math.log2(bgW / w)), sp = (eni() < 760 ? 0.0032 : 0.0026);
  const wash = isDark ? 0 : washFor(src);
  g.activeTexture(g.TEXTURE0);
  const pass = (from: WebGLTexture, sx: number, sy: number, l: number, wash: number, sat: number) => () => { g.bindTexture(g.TEXTURE_2D, from); g.uniform1i(blurU.uBg, 0); g.uniform2f(blurU.uSize, w, h); g.uniform2f(blurU.uStep, sx, sy); g.uniform1f(blurU.uLod, l); g.uniform1f(blurU.uWash, wash); g.uniform1f(blurU.uSat, sat); };
  toTex(blurP, w, h, t1, pass(bgT, sp, 0, lod, 0, 1)); toTex(blurP, w, h, pageT, pass(t1, 0, (sp * bgW) / bgH, 0, isDark ? 0.0 : wash, isDark ? 1.25 : 1.9));
  g.deleteTexture(t1); cover(); hepsiYeni(); kick();
}
/** darker pictures get a little more daylight in the page glass, so dark words always read well */
function washFor(src: Src) { try { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(src, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += 0.21 * d[i] + 0.72 * d[i + 1] + 0.07 * d[i + 2]; l /= 256 * 255; return Math.max(0.24, Math.min(0.6, 0.68 - l * 0.52)); } catch { return 0.6; } }
/** night pages (focus, evening, month picture) */
export function setDark(on: boolean) { on = on || siyah(); if (on === isDark) return; isDark = on; dark = on ? 1 : 0; simdiki = null; setGround(groundSrc); hepsiYeni(); kick(); }
function cover() { const va = eni() / boyu(), ia = bgW / bgH; const sx = ia > va ? va / ia : 1, sy = ia > va ? 1 : ia / va; img = [sx, sy, (1 - sx) / 2, (1 - sy) * 0.42]; }

// ── layers ───────────────────────────────────────────────────────────
/** every layer and the notebook: painted anew from the ground up */
function hepsiYeni() { worldDirty = true; is = null; layers.forEach((l) => { l.kirli = true; }); }
const dunyalar = new WeakMap<HTMLElement, Uclu<Anahtar>>();
/** the notebook is painted into this box; the one it leaves gives its memory back */
export function setWorld(kap: HTMLElement | null) { const o = world; if (kap) { world = dunyalar.get(kap) ?? new Uclu<Anahtar>(kap, null, true, sirala); dunyalar.set(kap, world); } else world = null; if (o && o !== world) o.bosalt(); if (is) is = null; worldDirty = true; if (kap) { init(); kick(); } document.documentElement.classList.toggle('gl', !!gl); }
/** the notebook as it can be seen now (the page turn takes its paper from it) */
export const dunyaResmi = (): Cv | null => { return world?.gorunur.cv ?? null; };
export function setShapes(s: WorldShape[], st: WorldStroke[]) { shapes = s; wstrokes = st; const pg = s.filter((x) => x.k === K.page).pop(); if (pg) { centre[0] = pg.x + pg.w / 2; centre[1] = pg.y + pg.h / 2; } worldDirty = true; kick(); }
const SEL = MATERIALS.map((m) => m[0]).join(',') + ',[data-g],[data-paint]';
const SKIP = `.pf-root,.no-glass,[hidden],${POPS}`;

export function addLayer(cv: Cv, root: HTMLElement, scroller: HTMLElement | null): () => void {
  if (!init()) return () => undefined;
  document.documentElement.classList.add('gl');
  const kap = cv.parentElement!; kap.querySelectorAll('canvas').forEach((c) => { if (c !== cv) c.remove(); });
  const L: Layer = { y: new Uclu<Anahtar>(kap, cv, false, sirala), root, scroller, items: [], map: new Map(), scan: true, measure: true, margin: scroller ? (scroller.matches('.scroll-y') ? 90 : 220) : root.matches('.scrim, .cr-scrim') ? 0 : arac() ? 56 : 36, clips: new Map(), fx: [], seen: NaN, vel: 0, kirli: true, tas: 0, sur: false, gor: [0, 1e5], sol: 0, ust: 0, mo: null as never, ro: null as never };
  L.mo = new MutationObserver((l) => {
    let scan = false, meas = false;
    for (const m of l) {
      if (kap.contains(m.target) || (m.type === 'childList' && [...m.addedNodes, ...m.removedNodes].every((n) => (n as Element).hasAttribute?.('data-detay')))) continue;
      if (m.type === 'childList') { scan = true; } else if (m.attributeName === 'style') meas = true; else scan = true;
    }
    if (scan) { L.scan = true; collect(L); } if (scan || meas) { L.measure = true; kick(); }
  });
  L.mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'data-g', 'data-v', 'data-r', 'data-on', 'data-turn', 'aria-checked', 'aria-pressed', 'aria-current', 'aria-selected', 'open', 'hidden', 'type', 'disabled', 'data-layer'] });
  L.ro = new ResizeObserver(() => { L.measure = true; kick(); }); L.ro.observe(root); if (scroller) L.ro.observe(scroller);
  layers.add(L); collect(L); kick();
  return () => { layers.delete(L); detaySil(L.y); L.mo.disconnect(); L.ro.disconnect(); kick();
    // a window that is going keeps its glass until it is gone (dokun.ts: `kapa` puts it back for its last moment): bare words over the page were the mess one saw
    setTimeout(() => { for (const l of layers) if (l.y.kap === kap) return; L.y.bosalt(); L.items.forEach((i) => { if (!L.root.closest('.su-giden')) i.el.removeAttribute('data-gl'); }); kick(); }, 650); };
}

export function setPageRenk(_r: Renk) { layers.forEach((l) => { l.scan = true; l.measure = true; l.kirli = true; }); kick(); }
const isRenk = (r: string | undefined): r is Renk => !!r && r in ROW;
let seedN = 0;
/** boxes of one kind take the eight voices of the palette in turn (prizma.ts: `ses`); the seed carries the voice into the shader (`bow`: id) */
const sira = new Map<number, number>();
const sesli = (k: number) => { const n = (sira.get(k) ?? seedN + k * 3) + 1; sira.set(k, n); const satir = (n % 8) * 4 + ((n >> 3) + n) % 4; return ((satir + 0.5) / 36 - 0.13 + 1 + (n % 3)) / 3.7; };
const satirOf = (seed: number) => Math.min(SES - 1, Math.floor(((seed * 3.7 + 0.13) % 1) * 36));
/** the desktop tools run one by one: each starts at its own place in the colour worlds */
export function setSeed(n: number) { seedN = n; }

function collect(L: Layer) {
  if (!L.scan) return; L.scan = false;
  const seen = new Set<Element>(), out: Item[] = [];
  const clipOf = new Map<Element, Element | null>();
  const findClip = (el: Element): Element | null => {
    const p = el.parentElement; if (!p || p === L.root || el === L.root) return null;
    if (clipOf.has(p)) return clipOf.get(p)!;
    const cs = getComputedStyle(p); const o = cs.overflowX !== 'visible' || cs.overflowY !== 'visible'; const r = o ? p : findClip(p); clipOf.set(p, r); return r;
  };
  L.root.querySelectorAll<HTMLElement>(SEL).forEach((el) => {
    if (el.closest(SKIP)) { el.removeAttribute('data-gl'); return; }
    const own = el.closest('[data-layer]'); if (own && own !== L.root && L.root.contains(own)) return; // a popup or inner list has its own layer
    const m = materialOf(el); if (!m) { if (L.map.has(el)) el.removeAttribute('data-gl'); return; }
    let it = L.map.get(el);
    if (!it) { it = { el, m, x: 0, y: 0, w: 0, h: 0, r: 0, clip: null, v: m.v ?? 0, tv: 0, hov: 0, seed: (++seedN, sesli(m.k)), row: 0, born: performance.now() / 1000, on: false, st: 0 }; it.v = target(it); }
    if (it.m.k !== m.k && it.m.k >= 0 && m.k >= 0 && !calm() && performance.now() - sonBas.t < 1500) it.eski = { m: it.m, row: it.row, v: it.v, t: 0, x: sonBas.x, y: sonBas.y };
    const m0 = it.m, r0 = it.row; it.m = m;
    const rk = el.dataset.r ?? (el.closest('[data-r]') as HTMLElement | null)?.dataset.r; const r = isRenk(rk) ? rk : m.renk; it.row = r ? ROW[r] + (m.deep ? DEEP : 0) : (m.deep ? 72 : 36) + satirOf(it.seed);
    if (m.row != null) it.row = m.row;
    // painted buttons: each in its own Prizma world, unless its colour means something (danger, a named colour)
    if (m === NAMED.boya && !el.dataset.r) it.row = 72 + satirOf(it.seed);
    if (m0 !== m || r0 !== it.row) it.yeni = true;
    if (m.yazi) { const z = el.textContent ?? ''; if (it.soz !== z) { it.soz = z; it.yeni = true; } }
    it.clip = findClip(el); it.oku = true;
    el.setAttribute('data-gl', m.name); seen.add(el); out.push(it);
  });
  L.map.forEach((o, el) => { if (!seen.has(el)) { if (o.on) kir(L, kutuOf(o)); L.map.delete(el); if (el.closest('[data-layer]') === L.root || !el.isConnected) el.removeAttribute('data-gl'); } }); // else: it moved into an inner list with its own layer
  out.forEach((i) => L.map.set(i.el, i)); L.items = out; L.measure = true;
}

const num = (s: string | undefined | null, d = 0) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : d; };
function target(i: Item): number {
  const el = i.el, k = i.m.k;
  if (k === K.drop || k === K.toggle) return el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-pressed') === 'true' || el.dataset.on === '1' || el.classList.contains('on') || el.classList.contains('done') || (el as HTMLInputElement).checked === true ? 1 : 0;
  if (k === K.tube || k === K.tubeV) { if (el.dataset.v != null) return Math.max(0, Math.min(1, num(el.dataset.v))); const c = el.firstElementChild as HTMLElement | null; return c ? Math.max(0, Math.min(1, num(c.style.width || c.style.height) / 100)) : 0; }
  if (el.dataset.v != null) return num(el.dataset.v);
  return i.m.v ?? 0;
}

/** a window that springs open: its layers are painted once, before it is seen, in the size they will have; then the finished picture grows with it. Its boxes are
 *  measured without that growing (`boy`), otherwise everything would be painted anew for every picture of the spring (that was the stutter of the sheets, 25 Dec 2026).
 *  A whole window at full sharpness in one go would make the page wait, so what flies open in the first quarter of a second is a lighter sketch (`tas`); the sharp picture
 *  is painted strip by strip meanwhile and melts in before the window has come to rest */
let acilan: { el: Element; son: number } | null = null;
export function acilis(el: Element, ms: number, hazir: () => void) {
  let oldu = false; const git = () => { if (oldu) return; oldu = true; acilan = { el, son: performance.now() + ms }; hazir(); kick(); }; if (!gl || !ci) { git(); return; } const now = performance.now(); acilan = null; is = null; layers.forEach((l) => { if (!el.contains(l.root)) return; l.tas = l.y.ust.k ? 0 : dpr() * 0.6; l.measure = true; ilerlet(l, 0); guncelle(l, now, true); }); tasi(); ci.sonra(git); setTimeout(git, 240);
}
const boy = (L: Layer) => (acilan && performance.now() < acilan.son && acilan.el.contains(L.root) ? parseFloat(getComputedStyle(acilan.el).scale) || 1 : 1);
const UZUN = new Set<number>([K.panel, K.row, K.field, K.blok]);
function measure(L: Layer) {
  L.measure = false;
  const b0 = L.root.getBoundingClientRect(), mg = L.scroller ? 0 : L.margin, bk = boy(L), esik = bk === 1 ? 0.02 : 0.6, o = { left: b0.left - mg * bk, top: b0.top - mg * bk }, eskiC = L.clips; L.clips = new Map();
  const canVis = 'checkVisibility' in HTMLElement.prototype;
  for (const i of L.items) {
    const b = i.el.getBoundingClientRect(), on0 = i.on, k0: Kutu = kutuOf(i), x0 = i.x, y0 = i.y, w0 = i.w, h0 = i.h, r0 = i.r, s0 = i.st, git = () => { if (on0) kir(L, k0); };
    i.on = b.width > 1 && b.height > 1 && (!canVis || (i.el as HTMLElement & { checkVisibility(o: object): boolean }).checkVisibility({ visibilityProperty: true, opacityProperty: false }));
    if (!i.on) { git(); continue; }
    // a box that does not fit into the window with its top and its foot shows only its two sides while the page is scrolled: lines that run
    // over the page and its corner. There the page itself is the box.
    // (Not in a small list of its own: there a row may well be nearly as tall as the list.)
    if (L.scroller && !L.scroller.matches('.scroll-y') && UZUN.has(i.m.k) && b.height > L.scroller.clientHeight * bk * 0.86) { i.on = false; git(); continue; }
    const g = i.m.grow ?? 0; i.x = (b.left - o.left) / bk - g; i.y = (b.top - o.top) / bk - g; i.w = b.width / bk + 2 * g; i.h = b.height / bk + 2 * g;
    if (i.oku) { i.oku = false; const s = getComputedStyle(i.el), r = s.borderTopLeftRadius; i.r = (r.endsWith('%') ? (Math.min(i.w, i.h) * parseFloat(r)) / 100 : parseFloat(r) || 0) + g; i.st = parseFloat(s.opacity); }
    i.tv = target(i); const oyna = Math.abs(i.x - x0) + Math.abs(i.y - y0) + Math.abs(i.w - w0) + Math.abs(i.h - h0) > esik; if (!oyna && on0) { i.x = x0; i.y = y0; i.w = w0; i.h = h0; }
    if (oyna || !on0 || i.yeni || i.r !== r0 || i.st !== s0) { if (oyna) git(); kir(L, kutuOf(i)); i.yeni = false; }
    if (i.v !== i.tv || (i.st2 != null && i.el.dataset.turn) || i.born > performance.now() / 1000 - 3) L.sur = true;
    if (i.clip && !L.clips.has(i.clip)) { const c = i.clip.getBoundingClientRect(); const n = [c.left - o.left, c.top - o.top, c.right - o.left, c.bottom - o.top].map((v) => v / bk), e = eskiC.get(i.clip); L.clips.set(i.clip, n); if (e && e.some((v, j) => Math.abs(v - n[j]) > esik)) kir(L, [Math.min(e[0], n[0]), Math.min(e[1], n[1]), Math.max(e[2], n[2]), Math.max(e[3], n[3])]); }
  }
}
/** how far the glass of a thing reaches past its box (glsl.ts: mar) */
const pay = (i: Item) => { const k = i.m.k; return i.m.yazi ? PAY + 2 : k < 0 ? 14 : k === K.blok ? 62 : k === K.panel || k === K.nav || k === K.frame || k === K.write ? 36 : 28; };
const kutuOf = (i: Item): Kutu => { const p = pay(i); return [i.x - p, i.y - p, i.x + i.w + p, i.y + i.h + p]; };
function kir(L: Layer, r: Kutu) { for (const q of L.y.l) if (q.k && r[3] > q.a && r[1] < q.b) kirEkle(q.kir, r); }

// ── brush strokes ────────────────────────────────────────────────────
type Geo = { b: WebGLBuffer; vao: WebGLVertexArrayObject; n: number; L: number; used: number };
const geo = new Map<Stroke, Geo>();
function cr(P0: number[][], step: number) {
  const o: number[][] = [], n = P0.length - 1;
  for (let k = 0; k < n; k++) { const a = P0[Math.max(k - 1, 0)], b = P0[k], c = P0[k + 1], d = P0[Math.min(k + 2, n)], m = Math.max(5, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let i = 0; i < m; i++) { const f = i / m; o.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f))); } }
  o.push(P0[n].slice(0, 3)); return o;
}
function geoOf(s: Stroke): Geo {
  let e = geo.get(s); if (e) { e.used = time; return e; }
  const g = gl!, q0 = cr(s.p, s.step ?? 3), v: number[] = []; let len = 0, pa: number | null = null; const ls = [0];
  for (let i = 1; i < q0.length; i++) { len += Math.hypot(q0[i][0] - q0[i - 1][0], q0[i][1] - q0[i - 1][1]); ls.push(len); }
  const raw = q0.map((_, i) => { const a = q0[Math.max(i - 2, 0)], b = q0[Math.min(i + 2, q0.length - 1)]; let an = Math.atan2(b[1] - a[1], b[0] - a[0]); if (pa != null) { while (an - pa > Math.PI) an -= 2 * Math.PI; while (an - pa < -Math.PI) an += 2 * Math.PI; } return (pa = an); });
  const sm = Math.max(2, Math.round((s.sm ?? q0[q0.length >> 1][2] * 0.35) / 3)), cum = [0]; raw.forEach((r, i) => cum.push(cum[i] + r));
  for (let i = 0; i < q0.length; i++) { const k = Math.min(sm, i, q0.length - 1 - i), an = (cum[i + k + 1] - cum[i - k]) / (2 * k + 1), w = Math.max(0.2, q0[i][2]), nx = -Math.sin(an), ny = Math.cos(an); for (const d of [-1, 1]) v.push(q0[i][0] + nx * w * d, q0[i][1] + ny * w * d, ls[i], d, w, an); }
  const vao = g.createVertexArray()!, b = g.createBuffer()!; g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW);
  const lp = 0, la = 1; g.enableVertexAttribArray(lp); g.vertexAttribPointer(lp, 2, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(la); g.vertexAttribPointer(la, 4, g.FLOAT, false, 24, 8);
  e = { b, vao, n: q0.length * 2, L: len, used: time }; geo.set(s, e); return e;
}
function sweep() { harf.forEach((e, el) => { if (!el.isConnected) { gl!.deleteTexture(e.t); harf.delete(el); } }); geo.forEach((e, s) => { if (time - e.used > 40) { gl!.deleteBuffer(e.b); gl!.deleteVertexArray(e.vao); geo.delete(s); } }); }

function strokeBegin(w: number, h: number) {
  const g = gl!, u = strokeU; g.useProgram(strokeP); g.uniform2f(u.uView, w, h); g.uniform1i(u.uRamp, 0); g.uniform1f(u.uT, uT);
}
function drawStroke(s: Stroke, x: number, y: number, k: number, cut = 1, rot = 0, cx = 0, cy = 0, op = 1) {
  const g = gl!, u = strokeU, e = geoOf(s); g.bindVertexArray(e.vao);
  g.uniform4f(u.uX, x, y, k, 0); g.uniform4f(u.uTr, Math.sin(rot), Math.cos(rot), cx * k, cy * k);
  g.uniform1f(u.uL, e.L * k); g.uniform1f(u.uSeed, s.seed ?? 1); g.uniform1f(u.uFray, s.fray ?? 0.5); g.uniform1f(u.uDry, s.dry ?? 0); g.uniform1f(u.uSat, s.sat ?? 1.08); g.uniform1f(u.uRag, (s.rag ?? 0) * k);
  g.uniform1f(u.uTail, s.tail === 0 || s.rag ? 0 : 1); g.uniform1f(u.uHead, s.head === 0 || s.rag ? 0 : 1); g.uniform1f(u.uOp, (s.op ?? 1) * op); g.uniform1f(u.uFold, s.fold ?? 0.8); g.uniform1f(u.uM, s.m ?? 0); g.uniform1f(u.uCut, cut);
  const rows = s.pal.slice(0, 2).map((r) => (s.sabit ? ROW[r] ?? 4 : yer(r))); while (rows.length < 6) rows.push(rows[0]); g.uniform1fv(u.uRow, rows); g.uniform1i(u.uNr, Math.min(2, s.pal.length));
  g.uniform1f(u.uW, k * Math.max(...s.p.map((q) => q[2] ?? 4)));
  g.drawArrays(g.TRIANGLE_STRIP, 0, e.n); stats.strokes++;
}

// ── the big words ──
const harf = new Map<Element, { key: string; t: WebGLTexture; w: number; h: number; bak: number; s: number }>();
function yazi(i: Item, x: number, y: number, w: number, h: number, s: number, op: number) {
  const g = gl!; let e = harf.get(i.el); const simdi = performance.now();
  const ks = yak ? Math.min(yak.s, 6) : s; if (!e || simdi - e.bak > 160 || e.s !== ks) { const key = yaziKey(i.el, ks); if (!e || e.key !== key) { const m = yaziKur(i.el, ks, ci!.yazar); if (!m) return; if (e) g.deleteTexture(e.t); g.activeTexture(g.TEXTURE0); const t = tex(false); ci!.harf(m.ham); e = { key, t, w: m.w, h: m.h, bak: simdi, s: ks }; harf.set(i.el, e); } e.bak = simdi; }
  const kx = i.w / (e.w - 2 * PAY), X = Math.round((x - PAY * kx) * s) / s, Y = Math.round((y - PAY * kx) * s) / s, u = yzU; g.useProgram(yzP); g.uniform2f(u.uView, w, h); g.uniform4f(u.uKutu, X, Y, e.w * kx, e.h * kx); g.uniform1f(u.uPay, PAY * kx); g.uniform1f(u.uDerin, DERIN * kx); g.uniform1f(u.uT, uT); g.uniform1f(u.uDark, dark); g.uniform1f(u.uSes, 0); g.uniform1f(u.uG, op); const b = i.b; g.uniform4f(u.uDok, b?.x ?? 0, b?.y ?? 0, b?.p ?? 0, b?.t ?? -2);
  g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, e.t); g.uniform1i(u.uHar, 5); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, rampT); g.uniform1i(u.uRamp, 0); g.bindVertexArray(tvao); g.drawArrays(g.TRIANGLES, 0, 3);
}

// ── drawing ──────────────────────────────────────────────────────────
let data = new Float32Array(24 * 256), count = 0;
/** what the next thing answers to a touch, and how far a new material has poured over it (place on the canvas, radius) */
let dok: Bas | null = null, ort: [number, number, number] | null = null;
function push(x: number, y: number, w: number, h: number, r: number, k: number, row: number, v: number, clip: number[] | null, seed: number, alpha: number, row2: number, st: number) {
  if ((count + 1) * 24 > data.length) { const d = new Float32Array(data.length * 2); d.set(data); data = d; }
  data.set([x, y, w, h, r, k, row, v, clip ? clip[0] : -1e4, clip ? clip[1] : -1e4, clip ? clip[2] : 1e4, clip ? clip[3] : 1e4, seed, alpha, row2, st, dok ? dok.x : 0, dok ? dok.y : 0, dok ? dok.p : 0, dok ? dok.t : -2, ort ? ort[0] : 0, ort ? ort[1] : 0, ort ? ort[2] : -1, dok ? dok.g : 0], count * 24); count++;
}
// The hidden canvas is only as high as one strip: it is carried over as a whole, however small the piece is.
let GW = 0, GH = 0;
let yx = 0, yy = 0, yh = 0, sirada: ParcaYer[] = [];
/** the pieces painted side by side go over to their canvases together, and what was put in line with them happens (isci.ts) */
function tasi() { const l = sirada; sirada = []; yx = yy = yh = 0; ci?.tasi(l); }
/** a free place for a piece on the hidden canvas */
function koy(W: number, H: number): [number, number] { if (yx + W > GW) { yy += yh; yx = yh = 0; } if (yy + H > GH) tasi(); const p: [number, number] = [yx, yy]; yx += W; yh = Math.max(yh, H); return p; }
function serit(W: number) { const y = Math.min(phone() ? 640 : 480, Math.ceil((boyu() + 440) * dpr())); if (W > GW || y !== GH) { tasi(); GW = Math.max(GW, W); GH = y; ci!.boy(GW, GH); } }
/** the piece that is painted now, in dots of the canvas it belongs to: left, top, width, height; and where it lies on the hidden one */
let parca = [0, 0, 0, 0, 0, 0];
const makas = () => { const g = gl!; g.enable(g.SCISSOR_TEST); g.scissor(parca[4], GH - parca[5] - parca[3], parca[2], parca[3]); };
function begin(w: number, h: number, s: number, X: number, Y: number, W: number, H: number) {
  const g = gl!; const [px, py] = koy(W, H); parca = [X, Y, W, H, px, py]; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(px - X, GH - py - Math.round(h * s) + Y, Math.round(w * s), Math.round(h * s)); makas(); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
}
/** where the picture on the screen stands, seen from this layer (it keeps the place it had when the leaf was begun, also while the page scrolls) */
let pA = [0, 0], zemNo = 0;
function quads(w: number, h: number, s: number, ox: number, oy: number) {
  const n = count; count = 0;
  for (let i = 0, j = 0; i < n; i = j) { const t = turOf(data[i * 24 + 5]); while (j < n && turOf(data[j * 24 + 5]) === t) j++; dizi(t, i, j, w, h, s, ox, oy); }
}
/** things that follow one another and belong to one program, in one go */
/** how wide the scrolling leaf is that is being painted (0: nothing scrolls) */
let enL = 0;
function dizi(t: number, i: number, j: number, w: number, h: number, s: number, ox: number, oy: number) {
  const p = quadPs[t]; if (!p) return; const g = gl!, u = quadUs[t]; g.useProgram(p); g.uniform2f(u.uView, w, h); g.uniform2f(u.uOff, ox, oy); g.uniform2f(u.uPa, pA[0], pA[1]); g.uniform2f(u.uPb, pA[0], pA[1]); g.uniform1f(u.uPm, 0); g.uniform1f(u.uS, s); g.uniform1f(u.uEn, enL); g.uniform2f(u.uKay, parca[0] - parca[4], GH - parca[5] + parca[1]); g.uniform2f(u.uCen, centre[0], centre[1]); g.uniform2f(u.uVp, eni(), boyu()); g.uniform1f(u.uT, uT); g.uniform1f(u.uAur, dark ? 0.6 : 0.62); g.uniform1f(u.uDark, dark); g.uniform2f(u.uEg, egim[0], egim[1]); g.uniform1f(u.uSay, saydam); g.uniform4f(u.uImg, img[0], img[1], img[2], img[3]);
  g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, bgT); g.uniform1i(u.uSharp, 3); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, pageT); g.uniform1i(u.uPage, 2); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, cauT); g.uniform1i(u.uCau, 1); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, zemler[zemNo].t); g.uniform1i(u.uZem, 4); g.uniform1f(u.uKis, arac() ? 0 : 1); g.uniform1f(u.uSade, dark && sade ? 1 : 0); dalgaV(u, false); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, rampT); g.uniform1i(u.uRamp, 0);
  g.bindVertexArray(qvao); g.bindBuffer(g.ARRAY_BUFFER, ibuf); g.bufferData(g.ARRAY_BUFFER, data.subarray(i * 24, j * 24), g.DYNAMIC_DRAW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, j - i);
}
/** the finished piece waits for the others of this picture */
function copy(c2: CanvasRenderingContext2D) { const [X, Y, ...z] = parca; sirada.push([c2, X - (kay0?.[0] ?? 0), Y - (kay0?.[1] ?? 0), ...z] as unknown as (typeof sirada)[0]); }
let cap = 3; export function setSharp(v: number) { cap = Math.max(2, v); }
const phone = () => Math.min(eni(), boyu()) <= 500 && (devicePixelRatio || 1) > 2;
/** always every dot the screen has, at rest and in motion (owner, 25 Dec 2026: the highest sharpness, always) */
const dpr = () => Math.min(devicePixelRatio || 1, cap);

// ── DRAWN NEARER with two fingers: the part that can be seen is painted once more at the full sharpness of the screen and laid exactly over the same picture
// ("detay"); round it the ordinary picture stays. The liquid rests meanwhile. So a page drawn five times nearer is as sharp as the words on it, for the price of one screen.
type Detay = { kap: HTMLElement; f: Yaprak<Anahtar>; X: number; Y: number; W: number; H: number; x0: number; y0: number; x1: number; y1: number };
let yak: { x0: number; y0: number; x1: number; y1: number; s: number } | null = null, yakB = 0; const detaylar = new Map<Uclu<Anahtar>, Detay>(), bayat = new Set<Uclu<Anahtar>>();
export const netlik = () => (yak ? Math.min(yak.s, 6) : Math.min(devicePixelRatio || 1, 3));
function detaySil(y?: Uclu<Anahtar>) { for (const [u, d] of [...detaylar]) if (!y || u === y) { detaylar.delete(u); d.kap.remove(); d.f.cv.width = d.f.cv.height = 0; u.kap.style.clipPath = ''; } }
/** the hand has come to rest: which part is seen now, and how near */
function yakinBak() {
  const v = visualViewport, k = v?.scale ?? 1; if (!v || !gl || frozen || k < 1.05 || arac()) { if (yak) { yak = null; detaySil(); uyan(false); kick(); } return; }
  const px = v.width * 0.1, py = v.height * 0.1, x = v.pageLeft - scrollX, y = v.pageTop - scrollY; yak = { x0: Math.max(0, x - px), y0: Math.max(0, y - py), x1: Math.min(eni(), x + v.width + px), y1: Math.min(boyu(), y + v.height + py), s: Math.min(devicePixelRatio * k, 9) };
  is = null; dalgalar.length = 0; if (world) bayat.add(world); layers.forEach((l) => bayat.add(l.y)); kick();
}
const yakinSonra = (ms = 170) => { clearTimeout(yakB); if (yak || (visualViewport?.scale ?? 1) > 1.04) yakB = window.setTimeout(yakinBak, ms); };
if (typeof window !== 'undefined') for (const t of ['resize', 'scroll'] as const) window.visualViewport?.addEventListener(t, () => yakinSonra());
/** the near picture of one layer (or of the notebook), for the moment its ordinary picture shows */
function detayBoya(u: Uclu<Anahtar>, L: Layer | null) {
  const b = u.ust, z = yak!; if (!b.k || !u.kap.isConnected) { detaySil(u); return; }
  let dx = 0, dy = 0, a0 = 0, a1 = b.h; if (L) { const R = L.root.getBoundingClientRect(), m = L.scroller ? 0 : L.margin; if (boy(L) !== 1) return; dx = R.left - m; dy = R.top - m + b.top; a0 = b.a - b.top; a1 = b.b - b.top; if (L.scroller) { const c = L.scroller.getBoundingClientRect(); a0 = Math.max(a0, c.top - dy); a1 = Math.min(a1, c.bottom - dy); } }
  const s = z.s, X = Math.max(0, Math.floor((z.x0 - dx) * s)), Y = Math.max(0, Math.floor(Math.max(a0, z.y0 - dy) * s)), W = Math.min(Math.round(b.w * s), Math.ceil((z.x1 - dx) * s)) - X, H = Math.min(Math.round(b.h * s), Math.floor(Math.min(a1, z.y1 - dy) * s)) - Y; if (W < 8 || H < 8) { detaySil(u); return; }
  const eski = detaylar.get(u), kap = document.createElement('div'), cv = document.createElement('canvas'); kap.className = u.kap.className; kap.setAttribute('aria-hidden', 'true'); kap.setAttribute('data-detay', ''); cv.width = W; cv.height = H; kap.append(cv);
  if (!L) kap.style.cssText = u.kap.style.cssText;
  const l = X / s, t = Y / s + b.top, w = W / s, h = H / s; cv.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;transform:translate3d(${l}px,${t}px,0);opacity:1`;
  const f = { ...b, cv, c2: cv.getContext('2d')!, s, W: Math.round(b.w * s), H: Math.round(b.h * s), kir: [], an: null } as Yaprak<Anahtar>, d: Detay = { kap, f, X, Y, W, H, x0: l, y0: Y / s, x1: l + w, y1: Y / s + h };
  detaylar.set(u, d); detayCiz(d, L, d.x0, d.y0, d.x1, d.y1);
  // the hole is half a px smaller than the picture that fills it: edge on edge, a hair of the ground shone through while scrolling
  u.enSon(() => { eski?.kap.remove(); if (detaylar.get(u) !== d) return; u.kap.after(kap); u.kap.style.clipPath = L ? `path(evenodd, "M-400 -400H40000V400000H-400ZM${l + 0.5} ${t + 0.5}H${l + w - 0.5}V${t + h - 0.5}H${l + 0.5}Z")` : ''; });
}
/** a box of the near picture (px of the leaf) */
function detayCiz(d: Detay, L: Layer | null, xa: number, ya: number, xb: number, yb: number) {
  xa = Math.max(xa, d.x0); ya = Math.max(ya, d.y0); xb = Math.min(xb, d.x1); yb = Math.min(yb, d.y1); if (xb - xa < 0.01 || yb - ya < 0.01) return;
  kay0 = [d.X, d.Y, d.X + d.W, d.Y + d.H]; if (L) boya(L, d.f, ya + d.f.top, yb + d.f.top, xa, xb); else dunyaBoya(d.f, ya, yb, xa, xb); kay0 = null;
}
/** the near pictures follow the ordinary ones */
function detayGuncel(now: number) {
  if (!yak || !gl || frozen) return; const hepsi: [Uclu<Anahtar>, Layer | null][] = [...layers].filter((l) => !alt(l)).map((l) => [l.y, l]); if (world && !ortu) hepsi.push([world, null]);
  for (const u of detaylar.keys()) if (!hepsi.some((q) => q[0] === u)) detaySil(u);
  // while the hand scrolls, the ordinary picture may be painted for its new place: a near picture of the old place beside it would show a cut, so it goes until the hand rests
  if (now - scrolledAt < 150) { for (const [u, d] of [...detaylar]) if (d.f.k !== u.ust.k || d.f.top !== u.ust.top || d.f.x !== u.ust.x || d.f.y !== u.ust.y) { detaySil(u); bayat.add(u); } return; }
  for (const [u, L] of hepsi) { const d = detaylar.get(u); if (!bayat.has(u) && d && d.f.k === u.ust.k && (!L || (d.f.top === u.ust.top && d.f.x === u.ust.x && d.f.y === u.ust.y))) continue; if (ci!.yolda() > 2) { kick(); return; } bayat.delete(u); detayBoya(u, L); }
}
/** where the canvas that is painted begins within its leaf, and where it ends (dots); null = it is the whole leaf */
let kay0: [number, number, number, number] | null = null;

/** rows y0 … y1 (px) of a leaf of the notebook */
function dunyaBoya(f: Yaprak<Anahtar>, y0: number, y1: number, xa = 0, xb = f.w) {
  const g = gl!, w = f.w, h = f.h, s = f.s, X = Math.max(kay0?.[0] ?? 0, Math.floor(xa * s)), W = Math.min(kay0?.[2] ?? f.W, Math.ceil(xb * s)) - X, k = f.k!; uT = k.T; zemNo = k.z; enL = 0; pA = [0, 0]; dok = ort = null; serit(W);
  const page = shapes.filter((x) => x.k === K.board || x.k === K.page || x.k === K.dock), rest = shapes.filter((x) => !page.includes(x)), son = Math.min(kay0?.[3] ?? f.H, Math.ceil(y1 * s));
  for (let Y = Math.max(kay0?.[1] ?? 0, Math.floor(y0 * s)); Y < son; Y += GH) {
    const H = Math.min(GH, son - Y), a = Y / s, b = (Y + H) / s; begin(w, h, s, X, Y, W, H);
    if (bgT) { g.useProgram(groundP); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, bgT); g.uniform1i(groundU.uBg, 0); g.uniform2f(groundU.uVp, w, h); g.uniform4f(groundU.uImg, img[0], img[1], img[2], img[3]); g.uniform1f(groundU.uS, s); g.uniform1f(groundU.uH, GH - parca[5] + Y); g.uniform1f(groundU.uX, X - parca[4]); tri(groundP); }
    // ribbon hangs from behind the notebook
    if (wstrokes.length) { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, rampT); strokeBegin(w, h); for (const x of wstrokes) if (x.y - 40 < b) drawStroke(x.s, x.x, x.y, x.k ?? 1); }
    for (const l of [page, rest]) { for (const x of l) if (x.y - 70 < b && x.y + x.h + 70 > a) push(x.x, x.y, x.w, x.h, x.r ?? 0, x.k, x.row ?? 0, x.v ?? 0, null, x.seed ?? 0.3, x.k === K.glint ? 0.11 : 1, x.row2 ?? 0, x.st ?? 0); quads(w, h, s, 0, 0); }
    copy(f.c2);
  }
}
const dunyaOlc = (f: Yaprak<Anahtar>) => { world!.olc(f, eni(), boyu(), dpr()); world!.yer(f, 0); f.a = 0; f.b = boyu(); };
/** the whole notebook at once, for the moment that is on the screen (only when it changed: another size, another ground) */
function drawWorld(now: number) {
  worldDirty = false; if (!world || !gl) return; stats.defter++; const i = world.bos(now), f = world.l[i]; isten(null); dunyaOlc(f); f.k = anahtar(); dunyaBoya(f, 0, f.h); world.gec(i, 0, now); if (yak) bayat.add(world);
}

const ease = (a: number, b: number, dt: number, sp: number) => (Math.abs(a - b) < 0.002 ? b : a + (b - a) * (1 - Math.exp(-dt * sp)));
/** everything in a layer that lives (springs, tubes that fill, colour that pours, paint that grows) takes one step; what it touched is painted anew. True while something still moves */
function ilerlet(L: Layer, dt: number): boolean {
  let surer = false; const [g0, g1] = L.gor, simdi = performance.now() / 1000;
  for (const i of L.items) {
    if (!i.on) continue; if (i.y + i.h < g0 - 60 || i.y > g1 + 60) { if (i.v !== i.tv) { i.v = i.tv; kir(L, kutuOf(i)); } continue; }
    let oyna = false; const v0 = i.v, h0 = i.hov; i.v = ease(i.v, i.tv, dt, i.m.k === K.drop ? 4.2 : 5); i.hov = ease(i.hov, hovered && (i.el === hovered || i.el.contains(hovered)) ? 1 : 0, dt, 9); if (i.v !== v0 || i.hov !== h0) oyna = true;
    if (i.b) { if (!yay(i.b, dt)) i.b = undefined; oyna = true; }
    if (i.m.k === K.sphere) { const t = num(i.el.dataset.turn), o = i.st2; i.st2 = ease(o ?? 0, t, dt, 2.2); if (o != null && Math.abs(i.st2 - o) > 0.0005) oyna = true; }
    if (i.eski) { i.eski.t += dt; if (i.eski.t >= 0.5) i.eski = undefined; oyna = true; }
    if (i.ciz != null) { i.ciz += dt; if (i.ciz > 3.4) i.ciz = undefined; oyna = true; }
    else if (simdi - i.born < 3.3 && !calm() && paintings.get(i.el)?.grow) oyna = true;
    if (oyna) { surer = true; kir(L, kutuOf(i)); }
  }
  if (L.fx.length) {
    const R = L.root.getBoundingClientRect(), M = L.scroller ? 0 : L.margin;
    L.fx = L.fx.filter((f) => {
      const p = f.k === K.sicra ? 66 : 26; kir(L, [f.x - p, f.y - p, f.x + f.w + p, f.y + f.h + p]); if (!yay(f.b, dt)) return false; surer = true;
      if (f.el?.isConnected) { const b = f.el.getBoundingClientRect(); f.x = b.left - R.left + M; f.y = b.top - R.top + M; f.w = b.width; f.h = b.height; kir(L, [f.x - p, f.y - p, f.x + f.w + p, f.y + f.h + p]); } return true;
    });
  }
  return surer;
}
/** the rows y0 … y1 of a leaf (px of the layer), or only a box in them. Nothing is changed here: the same leaf painted twice looks the same */
function boya(L: Layer, f: Yaprak<Anahtar>, y0: number, y1: number, xa = 0, xb = f.w) {
  const g = gl!, k = f.k!, s = f.s, sc = L.scroller, top = f.top, w = f.w, h = f.h; y0 = Math.max(0, y0 - top); y1 = Math.min(h, y1 - top); if (y1 <= y0 || xb <= xa) return;
  uT = k.T; zemNo = zemler[k.z].n === k.n ? k.z : anahtar().z; pA = sc ? [f.x, f.y] : [0, 0]; enL = sc ? w : 0; const ox = sc ? 0 : f.x, oy = sc ? top : f.y;
  const X = Math.max(kay0?.[0] ?? 0, Math.floor(xa * s)), W = Math.min(kay0?.[2] ?? f.W, Math.ceil(xb * s)) - X, son = Math.min(kay0?.[3] ?? f.H, Math.ceil(y1 * s)); if (W <= 0) return; serit(kay0 ? W : f.W);
  const cx0 = sc ? L.sol : f.x, cy0 = sc ? L.ust + top : f.y; // where the canvas begins on the screen
  for (let Y = Math.max(kay0?.[1] ?? 0, Math.floor(y0 * s)); Y < son; Y += GH) {
    const H = Math.min(GH, son - Y), A = Y / s, B = (Y + H) / s, l = X / s, r = (X + W) / s; begin(w, h, s, X, Y, W, H); stats.kat++;
    const vis: Item[] = [], tops: Item[] = [], sozler: Item[] = [];
    for (const i of L.items) {
      if (!i.on) continue; const y = i.y - top, p = pay(i); if (y + i.h + p < A || y - p > B || i.x + i.w + p < l || i.x - p > r) continue;
      const c = i.clip ? L.clips.get(i.clip) ?? null : null, cl = c ? [c[0], c[1] - top, c[2], c[3] - top] : null; const sd = i.m.seed ?? i.seed;
      if (i.m.k >= 0) {
        const soluk = i.el.matches(':disabled,[aria-disabled=true]') ? 0.5 : i.st < 1 ? Math.max(0.05, i.st) : 1;
        const ciz = (m: Mat, row: number, v: number) => push(i.x, y, i.w, i.h, i.r, m.k, row, m.k === K.boya || m.k === K.write || m.k === K.cam || m.k === K.krom ? i.hov : m.k === K.panel || m.k === K.nav ? m.v ?? 0 : v, cl, sd, soluk, m.row2 ?? (m.k === K.medal ? num(i.el.dataset.fill) : 0), m.k === K.sphere ? i.st2 ?? 0 : m.st ?? 0);
        if (i.eski) { // chosen or let go: the new material pours over the old one from the place that was touched
          const e = i.eski, X1 = e.x - cx0, Y1 = e.y - cy0, ex = Math.max(i.x - X1, 0, X1 - i.x - i.w), ey = Math.max(y - Y1, 0, Y1 - y - i.h), n = Math.hypot(ex, ey), q = Math.hypot(Math.max(Math.abs(X1 - i.x), Math.abs(X1 - i.x - i.w)), Math.max(Math.abs(Y1 - y), Math.abs(Y1 - y - i.h))) + 14, u = Math.min(1, e.t / 0.5);
          ciz(e.m, e.row, e.v); ort = [X1, Y1, n + (q - n) * (1 - (1 - u) ** 2.2)];
        }
        dok = i.b ?? null; ciz(i.m, i.row, i.v); dok = null; ort = null;
        if (i.m.halo || i.el.getAttribute('aria-current') === 'page' && i.m.k === K.nav) push(i.x - 1, y - 1, i.w + 2, i.h + 2, i.r + 1, K.halo, 0, 0, cl, sd, 1, 0, 0);
        if (i.m.k === K.panel && !i.m.plain) { const gs = 13; for (const [gx, gy, d] of [[i.x + 9, y + 8, 0], [i.x + i.w - 12, y + i.h - 9, 0.45]] as const) push(gx - gs, gy - gs, gs * 2, gs * 2, 0, K.glint, 0, 0, cl, (sd * 3 + d) % 1, 0.1, 0, 0); }
      }
      if (paintings.has(i.el)) vis.push(i); if (i.m.top) tops.push(i); if (i.m.yazi) sozler.push(i);
    }
    for (const q of L.fx) { const c = q.clip ? L.clips.get(q.clip) : null; dok = q.b; push(q.x, q.y - top, q.w, q.h, q.r, q.k, q.row, 0, c ? [c[0], c[1] - top, c[2], c[3] - top] : null, q.seed, 1, 0, 0); dok = null; }
    stats.items += count; quads(w, h, s, ox, oy); for (const i of sozler) yazi(i, i.x, i.y - top, w, h, s, i.st < 1 ? i.st : 1);
    if (vis.length) {
      strokeBegin(w, h); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, rampT); let tam = true; makas();
      for (const i of vis) {
        const p = paintings.get(i.el)!; const y = i.y - top, ins = p.clip ?? 0; const iw = i.w - 2 * ins, ih = i.h - 2 * ins; if (iw < 2 || ih < 2) continue;
        const kx = iw / p.w, ky = ih / p.h, ko = p.fit === 'cover' ? Math.max(kx, ky) : Math.min(kx, ky); const x0 = i.x + ins + (iw - p.w * ko) / 2, y0 = y + ins + (ih - p.h * ko) / 2;
        const c = i.clip ? L.clips.get(i.clip) ?? null : null; let box = c ? [c[0], c[1] - top, c[2], c[3] - top] : null; if (p.clip != null) { const b = [i.x + ins, y + ins, i.x + ins + iw, y + ins + ih]; box = box ? [Math.max(box[0], b[0]), Math.max(box[1], b[1]), Math.min(box[2], b[2]), Math.min(box[3], b[3])] : b; }
        if (box) { const a0 = Math.max(X, Math.floor(box[0] * s)), a1 = Math.min(X + W, Math.floor(box[0] * s) + Math.ceil((box[2] - box[0]) * s)), b1 = Math.min(Y + H, Math.floor(box[3] * s)), b0 = Math.max(Y, Math.floor(box[3] * s) - Math.ceil((box[3] - box[1]) * s)); if (a1 <= a0 || b1 <= b0) continue; g.scissor(a0 - X + parca[4], GH - parca[5] - (b1 - Y), a1 - a0, b1 - b0); tam = false; } else if (!tam) { makas(); tam = true; }
        const yine = i.ciz != null, age = yine ? i.ciz! : performance.now() / 1000 - i.born, n = p.strokes.length, rot = (p.sway ? Math.sin(uT * 1.1 + i.seed * 9) * p.sway * (1 + i.hov) : 0) + (yine ? Math.sin(age * 11) * Math.exp(-age * 4) * 0.3 : 0);
        for (let j = 0; j < n; j++) { const cut = (p.grow || yine) && !calm() ? Math.max(0, Math.min(1, (age - (j / n) * Math.min(2.4, n * 0.12)) / 0.7)) : 1; if (cut <= 0.02) continue; drawStroke(p.strokes[j], x0, y0, ko, cut * (2 - cut), rot, p.w / 2, p.h / 2, i.st < 1 ? i.st : 1); }
      }
      makas();
    }
    if (tops.length) { for (const i of tops) { dok = i.b ?? null; const c = i.clip ? L.clips.get(i.clip) ?? null : null; push(i.x, i.y - top, i.w, i.h, i.r, K.frame, 0, i.m.top!, c ? [c[0], c[1] - top, c[2], c[3] - top] : null, i.seed, 1, 0, 0); } dok = null; quads(w, h, s, ox, oy); }
    copy(f.c2);
  }
}
/** a leaf is made ready for a moment: its size, the rows it shows, the place on the screen it is painted for */
function yaprakAc(L: Layer, f: Yaprak<Anahtar>, k: Anahtar, w: number, h: number, top: number, R: DOMRect, s = dpr()) { L.y.olc(f, w, h, s); L.y.yer(f, top); f.k = k; f.x = R.left - (L.scroller ? 0 : L.margin); f.y = R.top - (L.scroller ? 0 : L.margin); f.a = f.b = top; f.kir = []; }
const son = (L: Layer, f: Yaprak<Anahtar>) => Math.min(f.top + f.h, L.scroller ? L.gor[1] + 40 : 1e9), ilk = (L: Layer, f: Yaprak<Anahtar>) => Math.max(f.top, L.scroller ? L.gor[0] - 40 : -1e9);
type Olcu = { w: number; h: number; H: number; R: DOMRect; v0: number; vh: number };
/** how large a layer is and which part of it can be seen; null = nothing of it */
function olcu(L: Layer): Olcu | null {
  const sc = L.scroller, R = L.root.getBoundingClientRect(); if (R.width < 4 || !L.root.isConnected) return null;
  const vr = sc ? sc.getBoundingClientRect() : R; if (vr.bottom < 0 || vr.top > boyu() || vr.width < 2) return null;
  const bk = boy(L), yuv = (v: number) => Math.ceil(v - 0.05), M = L.margin, w = yuv(sc ? R.width / bk : R.width / bk + 2 * M), vh = yuv(vr.height / bk), H = yuv(sc ? Math.max(4, R.height / bk) : R.height / bk + 2 * M), h = sc ? Math.min(vh + 2 * M, H) : H, v0 = sc ? (vr.top - R.top) / bk : 0;
  L.sol = R.left; L.ust = R.top; L.gor = sc ? [Math.max(0, v0), Math.min(H, v0 + vh)] : [0, H]; return { w, h, H, R, v0, vh };
}
/** the layer is brought up to date NOW: new parts, changed parts, the part that a scroll is about to show */
function guncelle(L: Layer, now: number, sakin = false) {
  if (L.scan) collect(L); if (L.measure) measure(L); const o = olcu(L); if (!o) return false; if (!L.items.length) { if (L.y.ust.w) L.y.bosalt(); isten(L); return false; }
  const { w, h, H, R, v0, vh } = o, s = L.tas || dpr(), sc = L.scroller; let f = L.y.ust; const yol = Number.isNaN(L.seen) ? 0 : v0 - L.seen; L.seen = v0; L.vel = L.vel * 0.5 + yol * 0.5;
  const topOf = () => (sc ? Math.max(0, Math.min(Math.round(L.vel > 1 ? v0 - 70 : L.vel < -1 ? v0 + vh + 70 - h : v0 - (h - vh) / 2), H - h)) : 0);
  if (!f.k || f.w !== w || f.h !== h || f.s !== s || L.kirli) { // everything anew, on a leaf that lies unseen; then it takes the place of the old one
    L.kirli = false; isten(L); const i = L.y.bos(now); f = L.y.l[i]; yaprakAc(L, f, anahtar(), w, h, topOf(), R, s); f.a = ilk(L, f); f.b = son(L, f); boya(L, f, f.a, f.b); L.y.gec(i, 0, now); L.y.l.forEach((q) => { q.kir = []; }); if (yak) bayat.add(L.y); return true;
  }
  if (sc && (L.gor[0] < f.a || L.gor[1] > f.b)) { // the scroll comes to rows that are not painted yet: only these are added, for the same moment, so that no seam can be seen
    L.y.bitir(); f = L.y.ust; const u0 = Math.max(0, L.gor[0] - 8), u1 = Math.min(H, L.gor[1] + 8);
    if (u0 < f.top || u1 > f.top + f.h) { // the canvas itself has to move on: what is painted is carried over
      isten(L); tasi(); const i = L.y.bos(now), y = L.y.l[i], e = f, top = topOf(); L.y.olc(y, w, h, s); L.y.yer(y, top); y.k = e.k; y.x = e.x; y.y = e.y; y.kir = e.kir.slice(); y.a = Math.max(top, e.a); y.b = Math.min(top + h, e.b);
      if (y.b - y.a > 4) { const d = Math.round((e.top - top) * s), a = Math.max(0, Math.round((y.a - top) * s)), b = Math.min(y.H, Math.round((y.b - top) * s)); SIRA.sonra(() => { y.c2.clearRect(0, 0, y.cv.width, y.cv.height); y.c2.drawImage(e.cv, 0, a - d, e.cv.width, b - a, 0, a, e.cv.width, b - a); }); } else { y.a = y.b = L.vel < 0 ? u1 : u0; }
      f = y; L.y.gec(i, 0, now);
    }
    const ileri = Math.min(f.h, Math.abs(L.vel) * 9 + 90);
    if (u1 > f.b) { const b = Math.min(f.top + f.h, u1 + ileri); boya(L, f, f.b, b); f.b = b; }
    if (u0 < f.a) { const a = Math.max(f.top, u0 - ileri); boya(L, f, a, f.a); f.a = a; }
  }
  if (sakin) L.y.bitir(); return yama(L, now);
}
/** only the changed boxes, on every leaf that can be seen, each for the moment that leaf belongs to */
function yama(L: Layer, now: number) {
  let n = 0; const top = (l: Yaprak<Anahtar>) => l.kir.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0); if (L.y.gecer(now) && top(L.y.ust) > L.y.ust.w * L.y.ust.h * 0.4) L.y.bitir();
  for (const f of L.y.gorunen(now)) { const l = f.kir, d = f === L.y.ust ? detaylar.get(L.y) : undefined; f.kir = []; for (const r of l) { boya(L, f, Math.max(r[1], f.a), Math.min(r[3], f.b), r[0], r[2]); if (d && d.f.k === f.k && d.f.top === f.top) detayCiz(d, L, r[0], r[1] - f.top, r[2], r[3] - f.top); n++; } } return n > 0;
}

let frozen = false;
/** windows that lie over the page: they live on while a sheet turns under them */
const PENCERE = '.scrim, .cr-scrim, .bell-kat';
// ── WHEN to paint. Nothing is painted unless something changed (owner, 24 Dec: the Mac grew hot). What changed is painted at once, and only that spot.
// The liquid has a clock of its own: a few times a second the next moment is painted, strip by strip, on leaves nobody sees, spread over the whole time until it
// is needed, so no single picture of the page ever waits for the graphics card; then the screen melts it in (uclu.ts). It never comes to rest while it can be seen
// (owner, 26 Dec: a liquid and lights that stop look frozen); with nobody near, the moments only follow each other more slowly, which costs a quarter and looks the same.
let ortu: Element | null = null;
let sonInsan = 0, sonOynak = 0, akHiz = 1, bek = 0;
/** somebody is there: the liquid flows again */
function uyan(oynak = true) { const n = performance.now(); if (oynak) sonOynak = n; const uyku = n - sonInsan > 1000; sonInsan = n; if (uyku || arac()) kick(); }
/** nobody has touched anything for a while */
const sakinMi = (now: number) => now - sonInsan > 2500;
/** a leaf that was painted by another way while the last moment came up (`isten`) still shows the moment before. The liquid may not come to rest like that: the leaf would keep other colours than the notebook round it */
const geride = (l: Layer) => { const k = l.y.ust.k; return !!k && !!simdiki && k !== simdiki && l.items.length > 0 && !!olcu(l); };
/** does the liquid flow now (or wear a new palette)? */
function canli(): boolean {
  if (frozen || document.hidden) return false; if (palAd(an()) !== anahtar().pal) return true; for (const l of layers) if ((l.tas || geride(l)) && !alt(l)) return true; return !calm() && !yak;
}
/** the same clock for the castle window, which has a painter of its own */
export const akiyor = () => canli();
/** ms from one moment of the liquid to the next: short while a wave runs or a hand moves, long otherwise. In between the screen melts them */
function sure(now: number) { for (const l of layers) if (l.tas) return 110; const d = dalgalar.length ? time - dalgalar[dalgalar.length - 1].t : 9; return Math.max(d < 1.3 ? 130 : d < 9 ? 190 : an().f > 0 ? 330 : now - scrolledAt < 400 && phone() ? 1100 : sakinMi(now) ? (phone() ? 900 : arac() ? 1000 : 800) : arac() ? 170 : now - sonOynak < 900 ? 190 : 270, Math.min(700, sonIs * 1.08)); }
type Is = { k: Anahtar; ms: number; yer: { L: Layer | null; i: number; at: number; b: number }[]; t0: number; px: number; bitti: boolean };
/** the next moment, under way; when the last one has come up fully; how long the last one took */
let is: Is | null = null, dolu = 0, sonIs = 0, aralik = 16, T0 = 0, T1 = 0, bas0 = 0, sure0 = 1;
/** this layer was painted by another way meanwhile: the moment under way leaves it out */
function isten(L: Layer | null) { if (is) is.yer = is.yer.filter((q) => q.L !== L); }
const alt = (l: Layer) => !!ortu && !ortu.contains(l.root);
function isBasla(now: number) {
  const ms = sure(now), k = zemin(T1 + (ms / 1000) * akHiz, Math.max(0, dolu - now) + ms); is = { k, ms, yer: [], t0: now, px: 0, bitti: false };
  if (world && !ortu && world.ust.k) { const i = world.bos(now), f = world.l[i]; dunyaOlc(f); f.k = k; is.yer.push({ L: null, i, at: 0, b: f.h }); is.px += f.W * f.H; }
  layers.forEach((L) => { if (alt(L) || !L.y.ust.k) return; const o = olcu(L); if (!o || !L.items.length) return; const i = L.y.bos(now), f = L.y.l[i], top = L.scroller ? Math.max(0, Math.min(Math.round(o.v0 - (o.h - o.vh) / 2), o.H - o.h)) : 0; yaprakAc(L, f, k, o.w, o.h, top, o.R); f.a = ilk(L, f); f.b = son(L, f); is!.yer.push({ L, i, at: f.a, b: f.b }); is!.px += f.W * (f.b - f.a) * f.s; });
}
function isle(now: number) {
  if (!is) { if (canli()) isBasla(now); else return; }
  const j = is!;
  if (!j.bitti) {
    if (ci!.yolda() > 1) return; // the painter is still busy with the last strips: it gets no more
    let but = j.px / Math.max(1, Math.floor(Math.min(j.ms * 0.8, 230) / aralik)); if (kirpik) but *= 0.6;
    while (but > 0) {
      const q = j.yer.find((v) => v.at < v.b); if (!q) { j.bitti = true; sonIs = now - j.t0; break; } const f = (q.L ? q.L.y : world!).l[q.i], W = f.W, n = Math.max(24, Math.min(Math.floor((GH || 400) / f.s) - 1, Math.ceil(but / (W * f.s)))), b = q.b - q.at - n < 40 ? Math.min(q.b, q.at + Math.floor((GH || 400) / f.s) - 1) : q.at + n;
      if (q.L) boya(q.L, f, q.at, b); else dunyaBoya(f, q.at, b); but -= W * (b - q.at) * f.s; q.at = b;
    }
    if (!j.bitti && j.yer.every((v) => v.at >= v.b)) { j.bitti = true; sonIs = now - j.t0; }
  }
  if (j.bitti && now >= dolu - aralik * 0.6) {
    for (const q of j.yer) { const y = q.L ? q.L.y : world; if (!y) continue; const f = y.l[q.i]; if (q.L) { if (!layers.has(q.L)) continue; const l = f.kir; f.kir = []; for (const r of l) boya(q.L, f, Math.max(r[1], f.a), Math.min(r[3], f.b), r[0], r[2]); } y.gec(q.i, q.L?.tas ? 160 : j.ms, now); if (q.L) q.L.tas = 0; if (!q.L) stats.defter++; }
    simdiki = j.k; T0 = time; T1 = j.k.T; bas0 = now; sure0 = j.ms; dolu = now + j.ms; is = null; if (canli()) isBasla(now);
  }
}
/** something else needs the graphics card more just now */
let kirpik = false;
function sonlandir() { is = null; dolu = 0; world?.bitir(); layers.forEach((l) => l.y.bitir()); time = T1; }
/** while a sheet is turning nothing is repainted: every bit of speed goes to the fold */
export function freeze(v: boolean) { if (v === frozen) return; frozen = v; if (v) detaySil(); else yakinSonra(60); if (v) { sonlandir(); tasi(); } else { last = performance.now(); layers.forEach((l) => { l.measure = true; }); hot(300); } }
function tick(now: number) {
  raf = 0; if (!gl) return; const ham = now - last; last = now; const dt = Math.min(0.1, ham / 1000 || 0.016);
  if (frozen) { // while a sheet turns only the thing that was touched outside the page (menu, bar) still answers
    let m = false; layers.forEach((l) => { const pen = !!l.root.closest(PENCERE); if (!pen && !l.root.closest('.cb-left, .cr-dock')) return; if (pen ? l.scan || l.measure || l.kirli || l.sur || now < hotUntil : l.items.some((i) => i.b || i.ciz != null || i.eski) || l.fx.length || l.sur) { if (l.scan) collect(l); l.measure = true; l.sur = ilerlet(l, dt); guncelle(l, now, true); if (l.sur) m = true; } }); tasi(); if (m) kick(); return;
  }
  if (ham > 5 && ham < 60) aralik = aralik * 0.9 + ham * 0.1; stats.items = stats.strokes = 0; frame++;
  time = T0 + (T1 - T0) * Math.max(0, Math.min(1, (now - bas0) / sure0));
  const kay = now - scrolledAt < 180; akHiz = calm() ? 0 : 1;
  let egil = false; for (const i of [0, 1]) { const d = egimH[i] - egim[i]; if (Math.abs(d) > 0.004) { egim[i] += d * (1 - Math.exp(-dt * 7)); egil = true; } }
  // a sheet that covers the phone: what lies under it is not painted at all
  if (phone()) { const o = document.querySelector('.cr-scrim, .scrim:has(> .dialog), .bell-kat'); if (o !== ortu) { ortu = o; is = null; if (!o) layers.forEach((l) => { l.measure = true; }); } }
  const sicak = now < hotUntil; let surer = egil, cok = false; if (sicak) layers.forEach((l) => { l.measure = true; });
  layers.forEach((l) => { if (alt(l)) return; if (l.scan) collect(l); if (l.measure) measure(l); if (l.sur || l.fx.length) { l.sur = ilerlet(l, dt); if (l.sur) surer = true; } if (guncelle(l, now)) cok = true; });
  if (worldDirty && !ortu) { drawWorld(now); cok = true; } kirpik = cok;
  // the phone: while the page is pushed the liquid flows on in small bites, the speed goes to the page
  if (kay && phone()) kirpik = true; isle(now); detayGuncel(now); tasi(); if (perdeVar()) perdeBak();
  if (frame % 240 === 0) sweep();
  if (import.meta.env.DEV) { stats.fps = stats.fps * 0.92 + (1 / dt) * 0.08; stats.neden = [surer && [...layers].filter((l) => l.sur).map((l) => l.root.className.slice(0, 18)).join('+'), sicak && 'sicak', kay && 'kay', is && 'is', worldDirty && 'dunya'].filter(Boolean).join(' '); }
  if (surer || sicak || kay || (worldDirty && !ortu) || (is && !is.bitti)) kick(); else if (is || canli()) { clearTimeout(bek); bek = window.setTimeout(kick, Math.max(0, dolu - performance.now() - aralik * 1.2)); }
}
/** the notebook and every box of the first page are painted: the curtain goes as soon as they lie on the screen */
let perdeSoz = false;
function perdeBak() {
  if (perdeSoz || worldDirty || !world?.ust.k || document.querySelector('.cr-loading') || !document.querySelector('#root')?.childElementCount) return; for (const l of layers) if (!alt(l) && (l.scan || (l.items.length && olcu(l) && (l.kirli || !l.y.ust.k)))) return;
  perdeSoz = true; const c = ci!; c.sonra(() => setTimeout(() => { if (ci === c) perdeKaldir(); else perdeSoz = false; /* that painter was lost on the way */ })); 
}
function kick() { if (!raf && gl) { clearTimeout(bek); raf = requestAnimationFrame(tick); } }
/** measure everything again for a while (something is moving or opening) */
export function hot(ms = 400) { hotUntil = Math.max(hotUntil, performance.now() + ms); kick(); }
export function remeasure() { layers.forEach((l) => { l.measure = true; l.kirli = true; }); kick(); }
/** the painting on this element is another one now */
export function boyandi(el: Element) { for (const L of layers) { const i = L.map.get(el); if (i) { i.yeni = true; L.measure = true; } } kick(); }
/** a new page is painted before it is shown: whole and sharp, but one strip per picture of the screen, so that nothing stands still meanwhile; then `bitti` */
export function hazirla(kok: Element, bitti: () => void) {
  if (!gl) { bitti(); return; } sonlandir(); type Is1 = { L: Layer; f: Yaprak<Anahtar>; i: number; at: number; b: number }; const yer: Is1[] = [], now = performance.now(), t0 = now, k = anahtar();
  layers.forEach((L) => { if (!kok.contains(L.root)) return; if (L.scan) collect(L); L.measure = true; measure(L); ilerlet(L, 0); const o = olcu(L); if (!o || !L.items.length) return; L.seen = o.v0; L.vel = 0; const i = L.y.bos(now), f = L.y.l[i], top = L.scroller ? Math.max(0, Math.min(Math.round(o.v0 - (o.h - o.vh) / 2), o.H - o.h)) : 0; yaprakAc(L, f, k, o.w, o.h, top, o.R); f.a = ilk(L, f); f.b = son(L, f); yer.push({ L, f, i, at: f.a, b: f.b }); });
  const adim = () => {
    if (!ci) { bitti(); return; } if (ci.yolda() > 1 && performance.now() - t0 < 1500) { requestAnimationFrame(adim); return; }
    const q = yer.find((v) => v.at < v.b);
    if (q) { const b = Math.min(q.b, q.at + Math.floor((GH || 400) / q.f.s) - 1); if (layers.has(q.L)) boya(q.L, q.f, q.at, b); tasi(); q.at = b; requestAnimationFrame(adim); return; }
    const n = performance.now(); for (const v of yer) if (layers.has(v.L)) { v.L.kirli = false; v.L.y.gec(v.i, 0, n); yama(v.L, n); } tasi(); ci.sonra(bitti);
  };
  adim();
}
/** bring everything up to date right now (page turn takes its copies from it) */
export function drawNow() { if (!gl) return; if (yak) { detaySil(); yakinSonra(); } const now = performance.now(); sonlandir(); layers.forEach((l) => { l.measure = true; ilerlet(l, 0); guncelle(l, now, true); }); if (worldDirty) drawWorld(now); tasi(); }

// ── touch (dokun.ts tells what was touched) ──
/** the spring under a pressed thing; false when it has come to rest */
function yay(b: Bas, dt: number): boolean {
  for (let n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; n > 0; n--) { b.hiz += ((b.hedef - b.p) * 820 - b.hiz * 25) * h; b.p += b.hiz * h; }
  if (b.t >= 0) { b.t += dt; return b.t < 1.6; } return b.hedef > 0 || Math.abs(b.p) > 0.02 || Math.abs(b.hiz) > 0.4;
}
let tutulan: Bas[] = []; const sonBas = { x: 0, y: 0, t: -1e9 };
export const sonDokunus = () => sonBas;
const yeniBas = (x: number, y: number, g: number): Bas => { const b = { x, y, p: 0.4, hiz: 9, hedef: 1, t: -1, g }; tutulan.push(b); return b; };
/** a finger or a key goes down on `el` (or on the glass of a box) */
export function bas(el: HTMLElement | null, x: number, y: number, g = 1) {
  sonBas.x = x; sonBas.y = y; sonBas.t = performance.now(); if (!gl || calm() || !el) return; let kendi = false;
  for (const L of layers) {
    if (!L.root.contains(el)) continue;
    const oz = L.map.get(el), kutu = !!oz && oz.m.k >= 0; // a thing with glass of its own answers for itself; what stands on it stays calm, only its painted sign joins in
    for (const i of L.items) {
      if (i.el !== el && (!el.contains(i.el) || (kutu && (i.m.k >= 0 || oz!.m.k === K.panel)))) continue; if (paintings.has(i.el) && i.m.k < 0) { i.ciz = 0; kendi ||= !!el.closest('.cr-dock'); L.sur = true; continue; } if (i.m.k < 0 && !i.m.yazi) continue;
      const r = i.el.getBoundingClientRect(), k = i.m.grow ?? 0; if (r.width < 2) continue; if (r.width > el.clientWidth * 0.6 || i.el === el) kendi = true;
      const lx = x - (r.left + r.width / 2), ly = y - (r.top + r.height / 2), mx = r.width / 2 + k, my = r.height / 2 + k; L.sur = true; i.b = yeniBas(Math.max(-mx, Math.min(mx, lx)), Math.max(-my, Math.min(my, ly)), g);
    }
  }
  if (!kendi) { const kok = el.closest('[data-layer]'), L = [...layers].find((l) => l.root === kok), r = el.getBoundingClientRect(); if (L && r.width > 3 && r.width < 420 && r.height < 260) { const o = L.root.getBoundingClientRect(), m = L.scroller ? 0 : L.margin; L.fx.push({ k: K.mercek, x: r.left - o.left + m, y: r.top - o.top + m, w: r.width, h: r.height, r: Math.min(16, r.height / 2, Math.max(8, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0)), row: 0, seed: (L.fx.length * 0.37 + r.left * 0.013 + r.top * 0.0071) % 1, b: yeniBas(x - (r.left + r.width / 2), y - (r.top + r.height / 2), g * 0.9), clip: null, el }); } }
  kick();
}
/** it is let go: the glass springs back; `calis` = it was a real click, so the ring, the colour and the light on the rim set out */
export function birak(calis: boolean) { for (const b of tutulan) { b.hedef = 0; if (calis) b.t = 0; } tutulan = []; kick(); }
/** a finished task: its drop bursts */
export function patla(el: HTMLElement) {
  if (!gl || calm()) return; for (const L of layers) { const i = L.map.get(el); if (!i) continue; const r = el.getBoundingClientRect(), o = L.root.getBoundingClientRect(), m = L.scroller ? 0 : L.margin; L.fx.push({ k: K.sicra, x: r.left - o.left + m, y: r.top - o.top + m, w: r.width, h: r.height, r: 0, row: i.row, seed: i.seed, b: { x: 0, y: 0, p: 0, hiz: 0, hedef: 0, t: 0, g: 1 }, clip: null, el: null }); } kick();
}

let hovered: Element | null = null; 
const katOf = (e: Element | null) => { const r = e?.closest('[data-layer]'); if (r) layers.forEach((l) => { if (l.root === r) l.sur = true; }); };
export function installEngine() {
  paletKur(); paletDinle(() => kick()); if (perdeVar()) init(); /* the painter builds its programs while the app is still loading */ perdeSakla(dunyaResmi);
  addEventListener('resize', () => { cover(); centre[0] = eni() / 2; worldDirty = true; hot(300); });
  for (const t of ['keydown', 'wheel', 'touchmove'] as const) document.addEventListener(t, () => uyan(false), { capture: true, passive: true });
  addEventListener('focus', () => uyan(false));
  document.addEventListener('scroll', (e) => { scrolledAt = performance.now(); if (yak) yakinSonra(200); layers.forEach((l) => { if (l.scroller !== e.target && l.root.contains(e.target as Node)) l.measure = true; }); kick(); }, { capture: true, passive: true });
  document.addEventListener('pointerover', (e) => { const o = hovered; hovered = e.pointerType === 'mouse' ? (e.target as Element) : null; if (o === hovered) return; katOf(o); katOf(hovered); kick(); }, { passive: true });
  document.addEventListener('pointerdown', () => { uyan(); hot(350); down = true; }, { passive: true, capture: true });
  let down = false; const up = () => { down = false; hot(450); };
  document.addEventListener('pointermove', (e) => { uyan(); el(e.clientX, e.clientY, performance.now()); if (down) hot(120); }, { passive: true, capture: true });
  document.addEventListener('pointerup', up, { passive: true, capture: true }); document.addEventListener('pointercancel', up, { passive: true, capture: true });
  for (const t of ['transitionrun', 'transitionend', 'animationstart', 'animationend', 'toggle', 'load'] as const) document.addEventListener(t, (e) => { if (t === 'transitionrun' && (e as TransitionEvent).propertyName.includes('color')) return; hot(t === 'load' ? 60 : 500); }, { capture: true, passive: true });
  document.addEventListener('input', () => hot(80), { capture: true, passive: true }); document.addEventListener('change', () => hot(300), { capture: true, passive: true });
  const yeniHarf = () => { harf.forEach((e) => { e.key = ''; }); remeasure(); }; document.fonts?.ready.then(yeniHarf); document.fonts?.addEventListener?.('loadingdone', yeniHarf);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); sonInsan = last; is = null; layers.forEach((l) => { l.measure = true; }); kick(); } });
  mq?.addEventListener?.('change', () => kick());
}

/** a still picture of a painting, drawn once at any size (share, print, wallpaper) */
export function snapshot(strokes: Stroke[], w: number, h: number, W: number, H: number, bg = '#0b0a12', pad = 0.06): Promise<HTMLCanvasElement | null> {
  if (!gl || !ci) return Promise.resolve(null); const g = gl, c = document.createElement('canvas'), ara = document.createElement('canvas'), x = c.getContext('2d')!, s = Math.min(1, 4096 / Math.max(W, H)), iw = W * (1 - 2 * pad), ih = H * (1 - 2 * pad), k = Math.max(iw / w, ih / h);
  const Ws = ara.width = Math.round(W * s), Hs = ara.height = Math.round(H * s); tasi(); GW = Ws; GH = Hs; ci.boy(Ws, Hs); uT = time; begin(W, H, s, 0, 0, Ws, Hs); strokeBegin(W, H); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, rampT); g.enable(g.SCISSOR_TEST); g.scissor(Math.round(W * pad * s), Hs - Math.round((H * pad + ih) * s), Math.round(iw * s), Math.round(ih * s));
  for (const q1 of strokes) drawStroke(q1, W / 2 - (w * k) / 2, H / 2 - (h * k) / 2, k); g.disable(g.SCISSOR_TEST); copy(ara.getContext('2d')!); tasi(); GW = GH = 0;
  return new Promise((bitti) => ci!.sonra(() => { c.width = W; c.height = H; x.fillStyle = '#eef0f6'; x.fillRect(0, 0, W, H); x.fillStyle = bg; x.fillRect(W * pad, H * pad, iw, ih); x.drawImage(ara, 0, 0, Ws, Hs, 0, 0, W, H); kick(); bitti(c); }));
}

/** how long one picture of each part really takes on the graphics card (development only: `await suOlc()`) */
if (import.meta.env.DEV) (window as unknown as { suOlc: (n?: number) => Promise<Record<string, number>> }).suOlc = async (n = 5) => {
  const g = gl!, o: Record<string, number> = {}, son = () => { sirada = []; yx = yy = yh = 0; g.bindFramebuffer(g.FRAMEBUFFER, null); return ci!.oku(0, 0, 1, 1); };
  const olc = async (ad: string, f: () => void) => { f(); await son(); const t = performance.now(); for (let i = 0; i < n; i++) { f(); await son(); } o[ad] = Math.round(((performance.now() - t) / n) * 10) / 10; };
  frozen = true; sonlandir(); await olc('sivi', () => { simdiki = zemin(time); }); if (world?.ust.k) await olc('defter', () => { const f = world!.ust; dunyaBoya(f, 0, f.h); }); for (const [i, l] of [...layers].entries()) { const f = l.y.ust; if (f.k) await olc(`kat${i} ${l.root.className.slice(0, 22)} ${f.W}x${Math.round((f.b - f.a) * f.s)} ${l.items.length}`, () => boya(l, f, f.a, f.b)); } frozen = false; hepsiYeni(); kick(); return o;
};
/** the liquid of all 18 palettes as one picture of 6 x 3 tiles, for the phone's widgets, which can run no painter (development only: `suSivi()` in the console gives ios/App/Widget/sivi.png as a data address; make it again after prizma.ts or zemin.ts changed) */
if (import.meta.env.DEV) (window as unknown as { suSivi: (n?: number) => Promise<string> }).suSivi = async (n = 256) => {
  const g = gl!, c = document.createElement('canvas'), x = c.getContext('2d')!, f = g.createFramebuffer(), t = tex(false); frozen = true; c.width = 6 * n; c.height = 3 * n;
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
  for (let i = 0; i < 18; i++) {
    const z = zeminOf(i); g.viewport(0, 0, n, n); g.disable(g.BLEND); g.disable(g.SCISSOR_TEST); g.useProgram(zemP); g.uniform2f(zemU.uR, 0.74, 0.74); g.uniform2f(zemU.uSize, n, n); g.uniform1f(zemU.uT, 31 + i * 7); g.uniform4f(zemU.uYer, 0, 0, 1, 1); g.uniform1f(zemU.uF, 0); g.uniform1f(zemU.uKomp, 0); g.uniform1i(zemU.uDn, 0); g.uniform3fv(zemU.uA, z); g.uniform3fv(zemU.uB, z); g.uniform2f(zemU.uNo, i + 1, i + 1); tri(zemP); const px = await ci!.oku(0, 0, n, n);
    const d = x.createImageData(n, n); for (let k = 0; k < n * n; k++) { let q = [0, 1, 2].map((j) => (px[k * 4 + j] / 255) ** 2); const e = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11, m = 0.27 + 0.2 * e; q = q.map((v) => Math.max(0, e + (v - e) * 1.12)); if (e > m) { const h = m / e; q = q.map((v) => v * h); const y = Math.max(0, Math.min(1, (Math.min(q[0], q[1]) - q[2]) / Math.max(m, 0.02))); q = [q[0] * (1 + 0.16 * y), q[1] * (1 - 0.17 * y), q[2] * (1 + 0.25 * y)]; } for (let j = 0; j < 3; j++) d.data[k * 4 + j] = Math.min(255, q[j] * 255 + 0.5); d.data[k * 4 + 3] = 255; } // smoked, so that light words stand on it (glsl.ts: cSiv)
    x.putImageData(d, (i % 6) * n, Math.floor(i / 6) * n);
  }
  g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(f); g.deleteTexture(t); frozen = false; kick(); return c.toDataURL('image/png');
};
