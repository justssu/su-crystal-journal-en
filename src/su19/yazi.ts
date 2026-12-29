// The big words of a page (the date on Home, the page titles) are not printed: they are cut from the same thing the notebook is made of and lie on the glass.
// The real words stay in the page, only unseen (they can be read aloud, chosen, translated); here their shapes are turned into a small height map once,
// and the painter lights them (engine.ts: `yazilar`). When the words, the type or the width change, the map is made anew.
import { parcala } from './emoji';
import { sozYaz, type Soz, type YaziHam } from './yaziPx';
type Yazi = { key: string; w: number; h: number; W: number; H: number; ham: YaziHam };
/** room round the words for their shadow and the smoke in the glass under them, in px of the page */
export const PAY = 46;
/** how deep the map goes: a letter is full height this far (px) from its edge */
export const DERIN = 9;
const cv = typeof document === 'undefined' ? null : typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(4, 4) : document.createElement('canvas');

export const yaziKey = (el: HTMLElement, s: number) => { const c = getComputedStyle(el); return `${el.textContent}|${c.fontSize}|${c.fontFamily.slice(0, 24)}|${el.offsetWidth}|${el.offsetHeight}|${s}`; };
/** red: the letter, green: how far inside, blue: its soft shadow, alpha: the smoke in the glass, a cloud round the words themselves (never the shape of their box) */
export function yaziKur(el: HTMLElement, s: number, orada = false): Yazi | null {
  const key = yaziKey(el, s), r = el.getBoundingClientRect(); if (!cv || r.width < 4 || !el.offsetWidth) return null; const k = el.offsetWidth / r.width, w = el.offsetWidth + 2 * PAY, h = el.offsetHeight + 2 * PAY, W = Math.round(w * s), H = Math.round(h * s); if (W * H > 1.6e7) return null;
  const c = cv.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D; // only to measure with
  const A = 6, aw = Math.ceil(w / A) + 1, ah = Math.ceil(h / A) + 1, buhar = new Float32Array(aw * ah);
  const soz: Soz[] = []; const git = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), q = document.createRange();
  for (let n = git.nextNode() as Text | null; n; n = git.nextNode() as Text | null) {
    const p = n.parentElement!; if (p.closest('svg, .sign')) continue; const cs = getComputedStyle(p), alt = !!p.closest('small, .emo'); if (cs.display === 'none' || cs.visibility === 'hidden') continue; c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    for (const m of (n.data as string).matchAll(/\S+/g)) for (const pr of parcala(m[0])) { const i0 = m.index! + pr.i; q.setStart(n, i0); q.setEnd(n, i0 + pr.s.length); const b = q.getClientRects()[0]; if (!b) continue; const x0 = (b.left - r.left) * k + PAY, y0 = (b.top - r.top) * k + PAY; for (let y = Math.max(0, Math.floor((y0 + b.height * k * .2) / A)); y <= Math.min(ah - 1, (y0 + b.height * k * .8) / A); y++) for (let x = Math.max(0, Math.floor((x0 - 5) / A)); x <= Math.min(aw - 1, (x0 + b.width * k + 5) / A); x++) buhar[y * aw + x] = 1; if (alt || pr.emoji) continue; /* an emoji prints itself (emoji.ts) */ const f = c.measureText(pr.s), kutu = f.fontBoundingBoxAscent + f.fontBoundingBoxDescent; soz.push({ f: c.font, s: cs.textTransform === 'uppercase' ? pr.s.toLocaleUpperCase(document.documentElement.lang || 'en') : pr.s, x: (b.left - r.left) * k + PAY, y: (b.top - r.top) * k + PAY + (b.height * k - kutu) / 2 + f.fontBoundingBoxAscent }); }
  }
  if (!soz.length) return null; const al = orada ? soz : sozYaz(cv, soz, W, H, s); // the painter's thread writes them itself: reading or sending the picture from here held the page up for 30 to 140 ms at every new page
  return { key, w, h, W, H, ham: { al, W, H, s, w, h, buhar, aw, ah, A, derin: DERIN } };
}
