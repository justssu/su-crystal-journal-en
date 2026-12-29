// The painter's own thread. It holds the hidden WebGL canvas and does what isci.ts writes down for it; whatever has to wait for the graphics card waits here,
// never the page (25 Dec 2026: with the card busy elsewhere, every carried-over piece had held up the page for 50 to 200 ms: that was the "freezing").
import { EL, OP, type Paket } from './gorev';
import { yaziPx, type YaziHam } from './yaziPx';

const port = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent<Paket>) => void) | null };
const c = new OffscreenCanvas(4, 4); let g: WebGL2RenderingContext | null = null; const o: unknown[] = [null];
c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); port.postMessage({ koptu: 1 }); });
function yap(l: unknown[]) {
  const G = g as unknown as Record<string, (...a: unknown[]) => unknown>;
  for (let i = 0; i < l.length;) {
    const ad = OP[l[i] as number], n = l[i + 1] as number, a = l.slice(i + 2, i + 2 + n); i += 2 + n;
    if (ad.startsWith('create')) { const id = a.shift() as number; o[id] = G[ad](...a); continue; }
    if (ad === 'getUniformLocation') { o[a[0] as number] = G[ad](o[a[1] as number], a[2]); continue; }
    if (ad === 'boy') { c.width = a[0] as number; c.height = a[1] as number; continue; }
    if (ad === 'harf') { const h = a[0] as YaziHam; g!.texImage2D(g!.TEXTURE_2D, 0, g!.RGBA, h.W, h.H, 0, g!.RGBA, g!.UNSIGNED_BYTE, yaziPx(h)); continue; }
    if (ad === 'bak') { const p = o[a[0] as number] as WebGLProgram; if (!g!.isContextLost() && !g!.getProgramParameter(p, g!.LINK_STATUS)) port.postMessage({ hata: `${g!.getProgramInfoLog(p)}\n${(g!.getAttachedShaders(p) ?? []).map((s) => g!.getShaderInfoLog(s)).join('\n')}` }); continue; }
    if (ad === 'oku') { const px = new Uint8Array((a[3] as number) * (a[4] as number) * 4); g!.readPixels(a[1] as number, a[2] as number, a[3] as number, a[4] as number, g!.RGBA, g!.UNSIGNED_BYTE, px); port.postMessage({ okundu: a[0], px }, [px.buffer]); continue; }
    const e = EL[ad]; if (e) for (const k of e) a[k] = a[k] ? o[a[k] as number] : null;
    G[ad](...a); if (ad === 'texImage2D' && a[5] instanceof ImageBitmap) a[5].close(); if (ad.startsWith('delete') && l[i - 1]) o[l[i - 1] as number] = null;
  }
}
port.onmessage = (e) => {
  const m = e.data;
  if (m.font) { try { const f = new FontFace(m.font.ad, m.font.b, { weight: '100 900' }), F = (self as unknown as { fonts: FontFaceSet }).fonts; void f.load().then(() => { F.add(f); port.postMessage({ font: 1 }); }, () => undefined); } catch { /* the page writes them */ } return; }
  if (m.ac) { g = c.getContext('webgl2', m.ac); port.postMessage({ hazir: !!g }); return; } if (!g) return;
  try { yap(m.l); } catch (x) { port.postMessage({ hata: String(x) }); }
  if (m.id) { const b = m.resim ? c.transferToImageBitmap() : null; port.postMessage({ id: m.id, b }, b ? [b] : []); }
};
