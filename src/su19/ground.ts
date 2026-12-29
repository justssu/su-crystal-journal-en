// The picture behind the notebook: the owner's own one, or this soft sky of coloured ribbons.
import { getPref, setPref } from '../lib/prefs';
/** plain black behind everything (owner, 24 Dec: for now). A choice of this device only; her wallpaper stays where it is and comes back from Settings */
export const siyah = () => !document.documentElement.classList.contains('arac') && getPref('zemin-siyah', '1') === '1';
export const setSiyah = (v: boolean) => setPref('zemin-siyah', v ? '1' : '0');
export function siyahGround() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 32, 32); c.dataset.duz = '1'; return c; }
let own: HTMLCanvasElement | null = null;
export function defaultGround(dark = false): HTMLCanvasElement {
  if (own && !dark) return own;
  const W = 1280, H = 800, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  const lin = (s: [number, string][]) => { const g = x.createLinearGradient(0, 0, W, H); s.forEach(([o, k]) => g.addColorStop(o, k)); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  const rad = (cx: number, cy: number, r: number, a: string, b: string) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  if (dark) { lin([[0, '#3a1d1c'], [0.5, '#121015'], [1, '#12302a']]); rad(W * 0.56, H * 0.44, W * 0.5, 'rgba(8,8,16,.78)', 'rgba(8,8,16,0)'); return c; }
  lin([[0, '#ffe6cc'], [0.3, '#fbf6ee'], [0.65, '#f6f7f2'], [1, '#dff3e6']]);
  rad(W * 0.9, H * 0.02, W * 0.42, 'rgba(150,235,220,.55)', 'rgba(150,235,220,0)'); rad(W * 0.06, H * 0.98, W * 0.4, 'rgba(255,196,120,.5)', 'rgba(255,196,120,0)');
  const f = (n: number, s: number) => { const r = Math.sin(n * 91.7 + s * 17.3) * 43758.5; return r - Math.floor(r); };
  const C = ['255,159,85', '255,216,79', '111,232,164', '95,220,234', '180,140,255', '255,128,104', '255,194,92'];
  x.lineCap = 'round';
  // soft ribbons: many thin see-through lines on top of each other instead of a blur filter (Safari has none)
  for (let i = 0; i < 9; i++) {
    const y0 = H * ((i / 8) * 1.25 - 0.15), a = H * (0.1 + 0.1 * f(i, 1)), w = H * (0.05 + 0.06 * f(i, 2));
    for (let j = 14; j >= 0; j--) { x.strokeStyle = `rgba(${C[i % 7]},${(0.075 * (0.7 + 0.5 * f(i, 3))).toFixed(3)})`; x.lineWidth = w * (0.35 + j * 0.125); x.beginPath(); x.moveTo(-W * 0.1, y0 + a); x.bezierCurveTo(W * 0.28, y0 - a * 2, W * 0.55, y0 + a * 2.6, W * 1.1, y0 - a * 1.6); x.stroke(); }
  }
  x.fillStyle = 'rgba(255,255,255,.26)'; x.fillRect(0, 0, W, H);
  own = c; return c;
}
