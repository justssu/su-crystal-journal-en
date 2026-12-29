// The answer of the glass (owner, 24 Dec: everything that is clicked must answer, in the most creative way). One family, taken from the material:
//  · down: the glass gives way under the finger, light of the thing's own voice gathers there, words and icon sink with it;
//  · up:   it springs back; a ring runs through the glass and on into the liquid under the leaf, the colour pours in from the touched place,
//          light runs round the chrome both ways and meets itself on the other side (glsl.ts: "the answer of the glass").
// What kind of thing it is decides the rest: painted signs paint themselves anew, a finished drop bursts, a chosen tab is poured full from the finger while
// the old one runs dry, marble whirls, balls turn, a day without a box of its own gets a lens for a moment, a picture shows the wave on itself,
// windows open out of the touched place like a hole in the liquid and close into it again. Nothing here waits: the button does its work at once.
import { acilis, bas, birak, calm, dalga, hot, patla, sonDokunus } from './engine';
import { POPS } from './materials';

const BASILIR = 'button, a[href], [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="checkbox"], summary, label, select, input, textarea, .mcell, .cal-cell, .task-row, .todo-row, .plan-row, .proj-card, .kcard, .opp-card, .pcard, .card, .tg-item, .gal-item, .pgal-item, .art-card, .nft-card, .damla, .check, .switch';
const KUTU = '[data-gl="panel"], [data-gl="row"], [data-gl="field"], [data-gl="frame"]', YAZI = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, select, [contenteditable="true"]', DAMLA = '.damla, .check, .td-check, .db-check, .blk-check, .art-check, .pgal-check';
type Basili = { el: HTMLElement | null; x: number; y: number; id: number; g: number; an: Animation | null; k: number; tip: string };
let simdi: Basili | null = null;

/** how far a thing of this size sinks */
const olcu = (el: HTMLElement) => { const m = Math.max(el.offsetWidth, el.offsetHeight * 1.6); return m < 70 ? 0.88 : m < 190 ? 0.94 : m < 420 ? 0.972 : m < 760 ? 0.988 : 1; };
const canli = (el: HTMLElement) => el.isConnected && typeof el.animate === 'function';
function gom(el: HTMLElement, k: number) { return k < 1 && canli(el) ? el.animate([{ scale: '1' }, { scale: String(k) }], { duration: 90, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }) : null; }
function yaylan(el: HTMLElement, k: number) { if (k >= 1 || !canli(el)) return; const d = 1 - k; el.animate([{ scale: String(k), easing: 'cubic-bezier(.2,.7,.3,1)' }, { scale: String(1 + d * 0.62), offset: 0.28, easing: 'ease-in-out' }, { scale: String(1 - d * 0.22), offset: 0.54, easing: 'ease-in-out' }, { scale: String(1 + d * 0.07), offset: 0.78, easing: 'ease-in-out' }, { scale: '1' }], { duration: 620 }); }
/** the small sign on a button leaps up and lands */
function simge(el: HTMLElement, yon: number) { el.querySelectorAll<SVGElement>(':scope svg').forEach((s, i) => { if (i > 1 || s.closest('.sign') || s.clientWidth > 60) return; s.animate([{ scale: '1', rotate: '0deg' }, { scale: '.72', rotate: `${-14 * yon}deg`, offset: 0.12 }, { scale: '1.32', rotate: `${17 * yon}deg`, offset: 0.4, easing: 'ease-in-out' }, { scale: '.95', rotate: `${-6 * yon}deg`, offset: 0.68, easing: 'ease-in-out' }, { scale: '1', rotate: '0deg' }], { duration: 560 }); }); }

let kat: HTMLElement | null = null; const ustKat = () => { if (!kat?.isConnected) { kat = document.createElement('div'); kat.className = 'su-dokun'; kat.setAttribute('aria-hidden', 'true'); (document.getElementById('root') ?? document.body).append(kat); } return kat; };
/** the wave on things the painter cannot reach: pictures, and the small menus with a face of their own */
function ustDalga(el: HTMLElement, x: number, y: number, resim: boolean) {
  const r = el.getBoundingClientRect(); if (r.width < 4) return; const s = getComputedStyle(el), w = document.createElement('i'), R = Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y)) + 10;
  w.className = resim ? 'su-d resim' : 'su-d'; w.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${s.borderRadius}`; const h = document.createElement('b'); h.style.cssText = `left:${x - r.left - R}px;top:${y - r.top - R}px;width:${2 * R}px;height:${2 * R}px`; w.append(h); ustKat().append(w);
  h.animate([{ scale: '.05', opacity: 1 }, { scale: '.8', opacity: 0.9, offset: 0.6 }, { scale: '1.1', opacity: 0 }], { duration: resim ? 820 : 560, easing: 'cubic-bezier(.15,.65,.35,1)' }).onfinish = () => w.remove();
}
const guc = (el: HTMLElement | null, kutu: boolean) => (!el ? 0 : kutu ? 0.6 : el.matches(YAZI) ? 0.5 : el.offsetWidth > 420 ? 0.8 : 1);
function bul(t: HTMLElement | null): { el: HTMLElement | null; kutu: boolean } {
  if (!t || t.closest('.pf-root, .ink-b, .masa canvas, .no-dokun')) return { el: null, kutu: false };
  let el = t.closest<HTMLElement>(BASILIR); if (el?.tagName === 'LABEL') el = el.querySelector<HTMLElement>('input[type="checkbox"], input[type="radio"]') && el.offsetWidth < 420 ? el : null;
  if (el && !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true') { const field = el.matches('input, textarea, select') && !el.hasAttribute('data-gl') ? el.closest<HTMLElement>('[data-gl="field"]') : null; return { el: field ?? el, kutu: false }; }
  return { el: t.closest<HTMLElement>(KUTU), kutu: true };
}
function indir(t: HTMLElement | null, x: number, y: number, id: number, tip: string) {
  if (simdi) kaldir(false); if (calm()) return; const { el, kutu } = bul(t), g = guc(el, kutu);
  if (kutu && tip === 'touch') { simdi = { el: null, x, y, id, g: 0.6, an: null, k: 1, tip }; return; } // a finger that only wants to scroll must not dent every box it lands on
  bas(el, x, y, g); const k = el && !kutu && !el.matches(YAZI) && !el.matches('.tg-item, .task-row, .ink-it') && !el.querySelector('input:not([type="checkbox"]), textarea, .scroller') ? olcu(el) : 1; simdi = { el, x, y, id, g, an: el ? gom(el, k) : null, k, tip }; hot(400);
}
function kaldir(calis: boolean, x = simdi?.x ?? 0, y = simdi?.y ?? 0) {
  const s = simdi; simdi = null; if (!s) return; s.an?.cancel(); birak(calis); const el = s.el; if (el) yaylan(el, calis ? s.k : (1 + s.k) / 2); if (!calis) { hot(300); return; }
  if (!el) { if (s.tip === 'touch') { bas(document.elementFromPoint(x, y)?.closest<HTMLElement>(KUTU) ?? null, x, y, 0.6); birak(true); } dalga(x, y, 0.8); return; }
  const damla = el.matches(DAMLA) ? el : null, acik = !!damla && (damla.classList.contains('on') || damla.classList.contains('done') || damla.getAttribute('aria-pressed') === 'true' || damla.getAttribute('aria-checked') === 'true');
  if (damla && !acik) { patla(damla); const r = damla.getBoundingClientRect(); dalga(r.left + r.width / 2, r.top + r.height / 2, 1.5); satir(damla); } else dalga(x, y, el.matches(YAZI) ? 0.35 : s.g * 0.85);
  simge(el, x < el.getBoundingClientRect().left + el.offsetWidth / 2 ? 1 : -1);
  const im = el.querySelector<HTMLElement>('img, video'); if (im && im.clientWidth > 44) ustDalga(im, x, y, true); else if (el.closest(POPS) || el.closest('.lb')) ustDalga(el, x, y, false);
  hot(900);
}
/** the colour of a finished drop runs on along its row */
function satir(d: HTMLElement) { const r = d.closest<HTMLElement>('[data-gl="row"]'); if (!r) return; const b = d.getBoundingClientRect(); bas(r, b.left + b.width / 2, b.top + b.height / 2, 0.8); birak(true); }

// ── windows and menus: they open out of the place that was touched, and close into it ──
const ACILIR = '.scrim, .cr-scrim, .cmenu, .acilir, .tag-sugg, .cmdk, .icon-grid, .db-pick, .db-addview-m, .bell-kat, .cr-sheet, .lb, .lightbox';
const giden = new WeakSet<Node>();
const yerinde = (el: HTMLElement) => { const r = el.getBoundingClientRect(), s = sonDokunus(), yeni = performance.now() - s.t < 1600, x = yeni ? s.x : r.left + r.width / 2, y = yeni ? s.y : r.top + r.height / 2; return { x: x - r.left, y: y - r.top, R: Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y)) + 60, cx: x, cy: y }; };
/** the rim of the opening: a ring of light in the colours of the moment */
function agiz(x: number, y: number, R: number, ac: boolean) { const h = document.createElement('u'); const r = Math.min(R, 1500); h.style.cssText = `left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px`; ustKat().append(h); const f = [{ scale: '.02', opacity: 1 }, { scale: '.62', opacity: 0.75, offset: 0.55 }, { scale: '1', opacity: 0 }]; h.animate(ac ? f : [{ scale: '.5', opacity: 0 }, { scale: '.25', opacity: 0.8, offset: 0.5 }, { scale: '.01', opacity: 0 }], { duration: ac ? 520 : 280, easing: ac ? 'cubic-bezier(.2,.75,.3,1)' : 'ease-in' }).onfinish = () => h.remove(); }
function ac(el: HTMLElement) {
  if (calm() || !canli(el) || el.closest('.pf-root')) return; const p = yerinde(el), pos = `${p.x.toFixed(0)}px ${p.y.toFixed(0)}px`; if (p.R < 70) return;
  agiz(p.cx, p.cy, p.R, true); dalga(p.cx, p.cy, 1.1); const ic = el.matches('.scrim, .cr-scrim') ? (el.querySelector<HTMLElement>('.dialog, .cr-sheet') ?? el) : el.matches('.lb, .lightbox') ? null : el;
  // it opens as soon as its glass is painted (a few thousandths of a second), never as bare words over the page below
  const bekle = el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 600 }); acilis(ic ?? el, 590, () => {
    bekle.cancel(); if (!el.isConnected || giden.has(el)) return;
    el.animate([{ clipPath: `circle(6px at ${pos})` }, { clipPath: `circle(${p.R}px at ${pos})` }], { duration: 460, easing: 'cubic-bezier(.22,.8,.3,1)' });
    if (ic) { const r = ic.getBoundingClientRect(), o = `${(p.cx - r.left).toFixed(0)}px ${(p.cy - r.top).toFixed(0)}px`; ic.animate([{ scale: '.86', transformOrigin: o, easing: 'cubic-bezier(.2,.8,.3,1)' }, { scale: '1.018', transformOrigin: o, offset: 0.5, easing: 'ease-in-out' }, { scale: '.996', transformOrigin: o, offset: 0.76, easing: 'ease-in-out' }, { scale: '1', transformOrigin: o }], { duration: 560 }); }
    hot(700);
  });
}
function kapa(el: HTMLElement, ev: Node) {
  if (calm() || giden.has(el) || !(ev instanceof HTMLElement) || !ev.isConnected || typeof el.animate !== 'function' || document.querySelector('.pf-root')) return;
  giden.add(el); el.classList.add('su-giden'); el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); el.style.pointerEvents = 'none'; el.style.animation = 'none'; ev.append(el); const s = getComputedStyle(el).position; if (s !== 'fixed' && s !== 'absolute') { el.remove(); return; }
  const p = yerinde(el), pos = `${p.x.toFixed(0)}px ${p.y.toFixed(0)}px`, son = () => el.remove(); if (p.R > 90) agiz(p.cx, p.cy, p.R, false);
  const a = el.animate([{ clipPath: `circle(${p.R}px at ${pos})` }, { clipPath: `circle(${p.R * 0.4}px at ${pos})`, offset: 0.6 }, { clipPath: `circle(0px at ${pos})` }], { duration: 270, easing: 'cubic-bezier(.4,.1,.7,.6)', fill: 'forwards' }); a.onfinish = son; a.oncancel = son; setTimeout(son, 500);
}

export function installDokun() {
  const P = { capture: true, passive: true };
  document.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button === 0) indir(e.target as HTMLElement, e.clientX, e.clientY, e.pointerId, e.pointerType); }, P);
  document.addEventListener('pointerup', (e) => { if (simdi?.id === e.pointerId) kaldir(Math.hypot(e.clientX - simdi.x, e.clientY - simdi.y) < 12, e.clientX, e.clientY); }, P);
  document.addEventListener('pointercancel', () => kaldir(false), P); document.addEventListener('dragstart', () => kaldir(false), P); addEventListener('blur', () => kaldir(false));
  document.addEventListener('scroll', () => { if (simdi) kaldir(false); }, P);
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'Enter' && e.key !== ' ')) return; const el = document.activeElement as HTMLElement | null; if (!el || el === document.body || el.isContentEditable || el.matches('textarea, select, input:not([type="checkbox"]):not([type="radio"])')) return;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; indir(el, x, y, -7, 'key'); setTimeout(() => { if (simdi?.id === -7) kaldir(true, x, y); }, 110);
  }, P);
  new MutationObserver((l) => {
    for (const m of l) {
      m.addedNodes.forEach((n) => { if (n instanceof HTMLElement && !giden.has(n)) { const el = n.matches(ACILIR) ? n : null; if (el) ac(el); } });
      m.removedNodes.forEach((n) => { if (n instanceof HTMLElement && !n.isConnected && n.matches(ACILIR)) kapa(n, m.target); });
    }
  }).observe(document.body, { childList: true, subtree: true });
}
