// Which paint is a picture closest to? Read once per picture from a tiny copy on this device, then remembered here.
import { useEffect, useState } from 'react';
import { RENKLER, type Renk } from './pal';
const KEY = 'su:hue19'; let mem: Record<string, Renk> | null = null;
const load = () => (mem ??= ((): Record<string, Renk> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* full */ } };
const near = (h: number): Renk => (h < 18 || h > 335 ? 'is' : h < 66 ? 'insan' : h < 160 ? 'beden' : h < 200 ? 'ev' : h < 252 ? 'atolye' : 'ogren');
async function read(url: string): Promise<Renk> {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data, sum: Partial<Record<Renk, number>> = {};
  for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), k = mx - Math.min(r, g, b); if (k < 0.12) continue; let h = mx === r ? ((g - b) / k) % 6 : mx === g ? (b - r) / k + 2 : (r - g) / k + 4; h = (h * 60 + 360) % 360; const n = near(h); sum[n] = (sum[n] ?? 0) + k * mx; }
  return RENKLER.reduce((a, b) => ((sum[b] ?? 0) > (sum[a] ?? 0) ? b : a), 'atolye' as Renk);
}
/** colours of the given pictures; reads the missing ones only while `on` */
export function useHues(list: { id: string; url: () => Promise<string | null | undefined> }[], on: boolean) {
  const [, tick] = useState(0); const [busy, setBusy] = useState(false); const ids = list.map((l) => l.id).join();
  useEffect(() => {
    if (!on) return; let stop = false; const m = load(), todo = list.filter((l) => !m[l.id]); if (!todo.length) return; setBusy(true);
    const work = async () => { for (let l = todo.shift(); l && !stop; l = todo.shift()) { try { const u = await l.url(); if (u) m[l.id] = await read(u); } catch { /* unreadable picture: stays without a colour */ } tick((n) => n + 1); } };
    Promise.all([work(), work(), work(), work()]).then(() => { store(); if (!stop) setBusy(false); });
    return () => { stop = true; store(); };
  }, [on, ids]); // eslint-disable-line react-hooks/exhaustive-deps
  return { of: (id: string) => load()[id], busy };
}
export const HUE_AD: Record<string, string> = { atolye: 'Blue', ev: 'Sea', beden: 'Green', insan: 'Amber', is: 'Red', ogren: 'Violet' };
