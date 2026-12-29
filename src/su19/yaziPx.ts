// The height map of the big words (yazi.ts), worked out from their shapes. Only numbers, no page: it runs in the painter's own thread (cizici.worker.ts).
/** distance to the nearest pixel outside, row by row and column by column (Felzenszwalb) */
function mesafe(f: Float32Array, W: number, H: number) {
  const n = Math.max(W, H), v = new Int32Array(n), z = new Float32Array(n + 1), g = new Float32Array(n);
  const bir = (o: number, st: number, len: number) => { let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 0; q < len; q++) g[q] = f[o + q * st]; for (let q = 1; q < len; q++) { let s = 0; for (;;) { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); if (s > z[k] || k === 0) break; k--; } if (s <= z[k]) { v[0] = q; k = 0; } else { k++; v[k] = q; z[k] = s; } z[k + 1] = 1e9; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; f[o + q * st] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (let y = 0; y < H; y++) bir(y * W, 1, W); for (let x = 0; x < W; x++) bir(x, W, H);
}
function yay(a: Float32Array, W: number, H: number, r: number, n: number) { const t = new Float32Array(a.length); for (let i = 0; i < n; i++) { for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r; x < W; x++) { s += (x + r < W ? a[o + x + r] : 0) - (x - r - 1 >= 0 ? a[o + x - r - 1] : 0); if (x >= 0) t[o + x] = s / (2 * r + 1); } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { s += (y + r < H ? t[(y + r) * W + x] : 0) - (y - r - 1 >= 0 ? t[(y - r - 1) * W + x] : 0); if (y >= 0) a[y * W + x] = s / (2 * r + 1); } } } }
export type YaziHam = { /** the shapes, or the words that the painter writes itself */ al: Uint8Array | Soz[]; W: number; H: number; s: number; w: number; h: number; buhar: Float32Array; aw: number; ah: number; A: number; derin: number };
export type Soz = { s: string; f: string; x: number; y: number };
/** writes the words and reads their shapes */
export function sozYaz(cv: OffscreenCanvas | HTMLCanvasElement, soz: Soz[], W: number, H: number, s: number) {
  cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D; c.setTransform(s, 0, 0, s, 0, 0); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; for (const q of soz) { c.font = q.f; c.fillText(q.s, q.x, q.y); }
  const d = c.getImageData(0, 0, W, H).data, a = new Uint8Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; return a;
}
let yazan: OffscreenCanvas | null = null;
/** red: the letter, green: how far inside, blue: its soft shadow, alpha: the smoke in the glass, a cloud round the words themselves (never the shape of their box) */
export function yaziPx({ al: gelen, W, H, s, w, h, buhar, aw, ah, A, derin }: YaziHam): Uint8Array {
  const al = gelen instanceof Uint8Array ? gelen : sozYaz(yazan ??= new OffscreenCanvas(4, 4), gelen, W, H, s), px = new Uint8Array(W * H * 4), D = new Float32Array(W * H), S = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const a = al[i]; D[i] = a > 127 ? 1e7 : 0; S[i] = a; }
  mesafe(D, W, H); for (let i = 0; i < D.length; i++) D[i] = Math.min(1, Math.sqrt(D[i]) / (derin * s)); yay(D, W, H, Math.max(1, Math.round(0.5 * s)), 2); yay(S, W, H, Math.max(1, Math.round(1.5 * s)), 2);
  yay(buhar, aw, ah, 3, 3); const sis = (x: number, y: number) => { const X = Math.min(aw - 1.001, x / A), Y = Math.min(ah - 1.001, y / A), i = X | 0, j = Y | 0, fx = X - i, fy = Y - j, o = j * aw + i, kn = Math.min(1, Math.min(x, y, w - x, h - y) / 22), kk = Math.max(0, kn); return ((buhar[o] * (1 - fx) + buhar[o + 1] * fx) * (1 - fy) + (buhar[o + aw] * (1 - fx) + buhar[o + aw + 1] * fx) * fy) * kk * kk * (3 - 2 * kk); };
  for (let i = 0; i < W * H; i++) { px[i * 4] = al[i]; px[i * 4 + 1] = Math.round(D[i] * 255); px[i * 4 + 2] = Math.round(S[i]); px[i * 4 + 3] = Math.round(255 * Math.min(1, sis((i % W) / s, ((i / W) | 0) / s))); }
  return px;
}
