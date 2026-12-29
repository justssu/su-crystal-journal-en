// Helping hands for a drawing: a trembling line grows calm, and a shape held still for a moment becomes a clean line, circle, triangle or box.
export type Nokta = [number, number, number];
const uz = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** how far the point lies from the stretch between two others */
export function parcaUzak(p: number[], a: number[], b: number[]) { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); }
/** the few corners a line really has */
export function koseler(p: Nokta[], e: number): Nokta[] {
  if (p.length < 3) return p; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = parcaUzak(p[i], p[0], p[p.length - 1]); if (d > m) { m = d; k = i; } }
  return m <= e ? [p[0], p[p.length - 1]] : [...koseler(p.slice(0, k + 1), e).slice(0, -1), ...koseler(p.slice(k), e)];
}
const ciz = (k: number[][], kapali: boolean): Nokta[] => { const out: Nokta[] = [], l = kapali ? [...k, k[0]] : k; for (let i = 1; i < l.length; i++) { const n = Math.max(2, Math.round(uz(l[i - 1], l[i]) / 7)); for (let j = i === 1 ? 0 : 1; j <= n; j++) out.push([l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * j) / n, l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * j) / n, 0.5]); } return out; };

/** the clean shape she meant, or nothing */
export function sekil(p: Nokta[]): { ad: 'line' | 'triangle' | 'box' | 'circle'; p: Nokta[] } | null {
  if (p.length < 6) return null; const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), kos = Math.hypot(x1 - x0, y1 - y0); if (kos < 36) return null;
  let boy = 0; for (let i = 1; i < p.length; i++) boy += uz(p[i - 1], p[i]); const a = p[0], z = p[p.length - 1], kiris = uz(a, z);
  if (kiris > boy * 0.9) { const duz = Math.abs(z[1] - a[1]) < kiris * 0.06 ? [z[0], a[1]] : Math.abs(z[0] - a[0]) < kiris * 0.06 ? [a[0], z[1]] : z; return { ad: 'line', p: ciz([a, duz], false) }; }
  if (kiris > kos * 0.32) return null;
  // closed: corners first, a circle when there are none
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1, r = p.map((q) => Math.hypot((q[0] - cx) / rx, (q[1] - cy) / ry)), sapma = Math.sqrt(r.reduce((t, v) => t + (v - 1) ** 2, 0) / r.length);
  if (sapma < 0.1) { const yuvarlak = Math.abs(rx - ry) < Math.max(rx, ry) * 0.16, R = (rx + ry) / 2, X = yuvarlak ? R : rx, Y = yuvarlak ? R : ry, n = Math.max(24, Math.round(((X + Y) * Math.PI) / 7)); return { ad: 'circle', p: Array.from({ length: n + 1 }, (_, i): Nokta => [cx + X * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), cy + Y * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2), 0.5]) }; }
  // begins at the point farthest from the middle, which is surely a corner
  const bas = p.reduce((m, q, i) => (uz(q, [cx, cy]) > uz(p[m], [cx, cy]) ? i : m), 0), halka = [...p.slice(bas), ...p.slice(0, bas), p[bas]]; let mid = 0; halka.forEach((q, i) => { if (uz(q, halka[0]) > uz(halka[mid], halka[0])) mid = i; });
  const k = [...koseler(halka.slice(0, mid + 1), kos * 0.09).slice(0, -1), ...koseler(halka.slice(mid), kos * 0.09).slice(0, -1)];
  if (k.length === 3) return { ad: 'triangle', p: ciz(k, true) };
  if (k.length === 4) { const egik = k.every((q) => Math.min(Math.abs(q[0] - x0), Math.abs(q[0] - x1)) > rx * 0.45 || Math.min(Math.abs(q[1] - y0), Math.abs(q[1] - y1)) > ry * 0.45); return { ad: 'box', p: ciz(egik ? k : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true) }; }
  return null;
}
