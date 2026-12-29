// SHA-256 for places where the browser does not offer it (FIPS 180-4).
export function sha256js(d: Uint8Array): string {
  const kok = (n: number, p: number) => { const x = n ** (1 / p); return ((x - Math.floor(x)) * 2 ** 32) | 0; }, asal: number[] = []; for (let n = 2; asal.length < 64; n++) if (asal.every((q) => n % q)) asal.push(n);
  const K = asal.map((n) => kok(n, 3)), H = asal.slice(0, 8).map((n) => kok(n, 2)), L = d.length, m = new Uint8Array(((L + 8) >> 6 << 6) + 64), w = new Int32Array(64), dv = new DataView(m.buffer), r = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  m.set(d); m[L] = 128; dv.setUint32(m.length - 8, Math.floor(L / 2 ** 29)); dv.setUint32(m.length - 4, (L << 3) >>> 0);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4); for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + w[i - 7] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) | 0; }
    let [a, b, c, e0, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (e0 + t1) | 0; e0 = c; c = b; b = a; a = (t1 + t2) | 0; }
    [a, b, c, e0, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
