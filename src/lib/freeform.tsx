// Serbest düzen: her ekrandaki her kutu taşınabilir / istenen boyuta getirilebilir / gizlenebilir; her yazı (buton, başlık, menü…) yeniden adlandırılıp gizlenebilir.
// Tüm ayarlar profiles.ui_prefs'te (boxes, renames, hidden_ui) ve hesapla eşitlenir. Mobilde (≤760px) boyut/taşıma uygulanmaz (çakışma olmasın), ad ve gizleme geçerlidir.
import { eni } from './ekran';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Eye, EyeOff, LayoutGrid, Magnet, Minimize2, Move, Pencil, RotateCcw, Rows3, Shapes, Space } from 'lucide-react';
import { sourceText } from './i18n';
import { useProfile } from './data';
import { usePrefsWriter, type UiPrefs } from './ui';
import { RenameDialog, useEditMode } from './layout';
/** the notebook is scaled with CSS zoom: screen rects and pointer positions are divided by it, so every value here is in page px */
const zk = () => { const c = document.documentElement.classList; return !c.contains('ref') || c.contains('pbook') ? 1 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k')) || 1; };
function zr(el: Element | null | undefined): DOMRect {
  if (!el) return undefined as unknown as DOMRect;
  const r = el.getBoundingClientRect(), k = zk();
  return new DOMRect(r.x / k, r.y / k, r.width / k, r.height / k);
}

/** w/h = desktop & tablet size; mh = phone height (on phones everything is one column, so only height is adjustable). */
export interface Box { x?: number; y?: number; w?: number; h?: number; mh?: number; mw?: number; hide?: boolean }
export interface CanvasItem { id: string; kind: 'note' | 'link' | 'label'; x: number; y: number; w: number; h: number; text?: string; color?: string; href?: string; icon?: string }

export function routeKey(p: string) {
  return `s19:${oldKey(p)}`; // Su19 starts from its own layout; layouts saved in older versions stay untouched
}
function oldKey(p: string) {
  const s = p.split('/').filter(Boolean);
  if (!s.length) return '/';
  if (s[0] === 'projects') return `/projects/${s[2] ?? (s[1] ? 'overview' : '')}`;
  if (s[0] === 'calendar') return `/calendar/${s[1] ?? 'month'}`;
  return `/${s[0]}`;
}
const desk = () => eni() > 760;
const snap = (n: number) => Math.round(n / 8) * 8;

// ── Yazı yeniden adlandırma (özgün metin → yeni metin) ──
const ORIG = new WeakMap<Text, string>();
const APPLIED = new WeakMap<Text, string>();
const TEXT_SEL = 'button, a, h1, h2, label, summary, .lbl, .tx, .btn';
const USER_DATA = '.task-row, .proj-card, .art-card, .opp-card, .page-card, .nft-card, .col-card, .block-row, .card, .qlinks, .pcard, .cr-proj, .cmenu, .fx-ui, textarea, input, select';
const own = (el: Element) => Array.from(el.childNodes).filter((n): n is Text => n.nodeType === 3 && !!n.nodeValue?.trim());
function origOf(n: Text) { const shown = (n.nodeValue ?? '').trim(), t = sourceText(n); return ORIG.get(n) && (t === ORIG.get(n) || shown === APPLIED.get(n)) ? ORIG.get(n)! : t; }
export function renamableAt(target: EventTarget | null): { el: HTMLElement; node: Text; orig: string; interactive: HTMLElement | null } | null {
  const t = (target as HTMLElement | null)?.closest?.(TEXT_SEL) as HTMLElement | null;
  if (!t || t.closest(USER_DATA)) return null;
  const node = own(t)[0] ?? own(t.querySelector('span, b') ?? t)[0];
  if (!node) return null;
  return { el: t, node, orig: origOf(node), interactive: t.closest('button, a, .btn') as HTMLElement | null };
}

function applyText(node: Text, renames: Record<string, string>) {
  const cur = node.nodeValue ?? '', shown = cur.trim();
  if (!shown) return null;
  const src = sourceText(node); // English source even while the TR switch shows Turkish
  let orig = ORIG.get(node);
  if (orig === undefined || !(src === orig || shown === APPLIED.get(node))) { orig = src; ORIG.set(node, src); APPLIED.delete(node); }
  const want = renames[orig];
  if (want && want !== shown) { node.nodeValue = cur.replace(shown, want); APPLIED.set(node, want); }
  else if (!want && APPLIED.has(node) && shown === APPLIED.get(node)) { node.nodeValue = cur.replace(shown, orig); APPLIED.delete(node); }
  return orig;
}

// ── Kutular ──
/** key = stable id (hero, sortable card id), so a placed box is found again even when its heading changes (e.g. the date);
 *  alt = the older heading-based key, still read for layouts saved earlier. */
export function listBoxes(): { el: HTMLElement; key: string; alt: string }[] {
  const seen = new Map<string, number>();
  const out: { el: HTMLElement; key: string; alt: string }[] = [];
  // '.glass[data-fx-key]' = record cards that opted in as layout boxes (project cards: move & resize like Home)
  document.querySelectorAll<HTMLElement>('.main .glass.panel, .main .hero, .main .cv-item, .main .glass[data-fx-key]').forEach((el, i) => {
    if (el.closest('.cb-clone')) return;
    if (el.dataset.fxKey) { out.push({ el, key: el.dataset.fxKey, alt: el.dataset.fxKey }); return; }
    // records (idea/project/opportunity cards) are data, not layout boxes
    if (el.matches('.hafta')) return; // the week strip belongs to the page heading
    if (el.parentElement?.closest('.glass.panel, .hero') || el.parentElement?.closest('.cards, .page-cards')) return;
    const h = el.querySelector('h2, h1');
    const tn = h ? own(h)[0] : null;
    const title = (tn ? origOf(tn) : h?.textContent?.trim()) || `box${i}`;
    const n = seen.get(title) ?? 0; seen.set(title, n + 1);
    const alt = n ? `${title}#${n}` : title;
    const id = el.parentElement?.dataset.fxId;
    const base = el.classList.contains('hero') ? 'hero' : id ? `ed:${id}` : '';
    let key = base || alt;
    if (base) { const m = seen.get(`@${base}`) ?? 0; seen.set(`@${base}`, m + 1); if (m) key = `${base}#${m}`; }
    out.push({ el, key, alt });
  });
  return out;
}
/** Saved entry for a box: by stable key, else by the old heading key (the hero's old key was a date: any "box that isn't claimed"). */
function savedFor<T>(m: Record<string, T>, key: string, alt: string): T | undefined {
  if (m[key] !== undefined) return m[key];
  if (m[alt] !== undefined) return m[alt];
  if (key === 'hero') { const old = Object.keys(m).find((k) => /(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/.test(k)); if (old) return m[old]; }
  return undefined;
}
/** The saved map re-keyed to the current stable keys (entries of boxes not on screen are kept). */
function rekey<T>(m: Record<string, T>, list: { key: string; alt: string }[]): Record<string, T> {
  const out: Record<string, T> = { ...m };
  for (const { key, alt } of list) {
    const v = savedFor(m, key, alt);
    if (v === undefined) continue;
    if (alt !== key) delete out[alt];
    if (key === 'hero') Object.keys(out).forEach((k) => { if (/(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/.test(k)) delete out[k]; });
    out[key] = v;
  }
  return out;
}
/** Boxes stay in the page flow (no free x/y offsets: those made boxes overlap). Only width/height and hide apply.
 *  Old saved x/y values are ignored. Reordering is done with the drag handle of sortable sections. */
/** The element that is actually sized: the sortable wrapper (.ed-item) when the box sits directly in one, else the box. */
function sizeTarget(el: HTMLElement): HTMLElement {
  const p = el.parentElement;
  return p && p.classList.contains('ed-item') ? p : el;
}
/** Grid parent → width becomes a column span (neighbours reflow, nothing overlaps); other parents → px width (max 100%). */
function gridInfo(parent: HTMLElement | null) {
  if (!parent) return null;
  const cs = getComputedStyle(parent);
  if (!cs.display.includes('grid')) return null;
  const cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length;
  if (cols < 2) return null;
  const gap = parseFloat(cs.columnGap) || 0;
  const colW = (parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - gap * (cols - 1)) / cols;
  return { cols, gap, colW };
}
function spanFor(w: number, g: { cols: number; gap: number; colW: number }) {
  return Math.max(1, Math.min(g.cols, Math.round((w + g.gap) / (g.colW + g.gap))));
}
/** a width saved on a wider window may be a hair too wide here: a column or two less, and the box keeps its place in the row */
function siraya(t: HTMLElement, n: number, cols: number) {
  if (cols < 40) return n; if ((t.parentElement?.clientWidth ?? 9999) < 900) return n > cols * 0.72 ? cols : cols / 2; // a narrower page: two boxes side by side, or one alone
  let x = 0;
  for (let e = t.parentElement?.firstElementChild; e && e !== t; e = e.nextElementSibling) { if (!(e as HTMLElement).offsetWidth) continue; const m = /span (\d+)/.exec(getComputedStyle(e).gridColumn), s = m ? Number(m[1]) : cols; x = x + s > cols ? s : x + s; }
  return x < cols && x + n > cols && x + n <= cols + 4 ? cols - x : n;
}
function paintBox(el: HTMLElement, b: Box | undefined, wideNow = desk()) {
  const t = sizeTarget(el);
  if (t !== el && /\bfx-(w|h|span)\b/.test(el.className)) { el.classList.remove('fx-w', 'fx-h', 'fx-span'); el.style.removeProperty('--fx-w'); el.style.removeProperty('--fx-h'); el.style.removeProperty('--fx-span'); }
  const hh = wideNow ? b?.h : b?.mh;
  const ww = wideNow ? b?.w : b?.mw;
  const useW = !!ww, useH = !!hh;
  const g = useW ? gridInfo(t.parentElement) : null;
  t.classList.toggle('fx-span', !!g); t.classList.toggle('fx-w', useW && !g); t.classList.toggle('fx-h', useH);
  el.classList.toggle('fx-hide', !!b?.hide);
  if (g) t.style.setProperty('--fx-span', String(siraya(t, spanFor(ww!, g), g.cols))); else t.style.removeProperty('--fx-span');
  if (useW && !g) t.style.setProperty('--fx-w', `${ww}px`); else t.style.removeProperty('--fx-w');
  if (useH) t.style.setProperty('--fx-h', `${hh}px`); else t.style.removeProperty('--fx-h');
  el.style.removeProperty('--fx-x'); el.style.removeProperty('--fx-y');
}
/** While a box is being resized (and until the saved prefs catch up) the engine paints this value, not the stored one. */
const LIVE = new Map<HTMLElement, Box>();

// ── Free placement (tablet & computer) ──
// Each screen can be switched to free placement: every box sits exactly where the user drops it (x and width as a share of the
// page width, y and height in px), and boxes never overlap: a minimum gap (default 24 px, adjustable) is always kept,
// boxes in the way are pushed down. Saved per screen and per device class (computer > 1100 px, tablet 761–1100 px).
/** s = the user chose this size (kept exactly, content scrolls inside); z = stacking order in the rule-less mode */
interface FreeItem { x: number; y: number; w: number; h: number; s?: 1; z?: number }
/** grid = boxes stay in the page's rows/columns · snap = anywhere, no overlap · raw = no rules at all */
export type LayoutMode = 'grid' | 'snap' | 'raw';
export type FreeMap = Record<string, FreeItem>;
const GAP_DEFAULT = 24, MIN_H = 48;
// both notebooks (picture / crystal) share one stage, so they share one free layout
const freeKey = (rk: string) => `${rk}|${eni() > 1100 ? 'd' : eni() > 760 ? 't' : 'p'}`;
function modeOf(ui: UiPrefs, rk: string): LayoutMode { const k = freeKey(rk); return ui.layout_mode?.[k] ?? (ui.free_layout?.[k] ? 'snap' : 'grid'); }
let LIVE_FREE: { key: string; map: FreeMap } | null = null;
let repaint: () => void = () => {};
interface Px { k: string; x: number; y: number; w: number; h: number; s?: 1; z?: number }
const hit = (a: Px, b: Px, g: number) => a.x < b.x + b.w + g - 0.5 && b.x < a.x + a.w + g - 0.5 && a.y < b.y + b.h + g - 0.5 && b.y < a.y + a.h + g - 0.5;
const toPx = (m: FreeMap, W: number): Px[] => Object.entries(m).map(([k, v]) => ({ ...v, k, x: v.x * W, w: v.w * W }));
const toMap = (ps: Px[], W: number): FreeMap => Object.fromEntries(ps.map(({ k, ...p }) => [k, { ...p, x: +(p.x / W).toFixed(4), y: Math.round(p.y), w: +(p.w / W).toFixed(4), h: Math.round(p.h) }]));
/** Pushes `o` down until it stands clear of every placed box, then it counts as placed too. */
function dropBelow(o: Px, placed: Px[], gap: number) {
  for (let guard = 0, moved = true; moved && guard < 200; guard++) { moved = false; for (const p of placed) if (hit(o, p, gap)) { o.y = p.y + p.h + gap; moved = true; } }
  placed.push(o);
}
/** Keeps `fixed` where it is and pushes every box that comes too close further down (never sideways, never up). */
function resolveFree(m: FreeMap, fixed: string | null, gap: number, W: number): FreeMap {
  const ps = toPx(m, W);
  const act = fixed ? ps.find((p) => p.k === fixed) : undefined;
  const placed: Px[] = act ? [act] : [];
  for (const o of ps.filter((p) => p !== act).sort((a, b) => a.y - b.y || a.x - b.x)) {
    dropBelow(o, placed, gap);
  }
  return toMap(ps, W);
}
/** Moving a box: boxes keep their columns and are stacked in the order of their middle line, the dragged one
 *  included, so it swaps places with any box whose middle it passes (others slide out of the way). */
function flowFree(m: FreeMap, gap: number, W: number): FreeMap {
  const ps = toPx(m, W).sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2) || a.x - b.x), placed: Px[] = [];
  for (const o of ps) { o.y = 0; dropBelow(o, placed, gap); }
  return toMap(ps, W);
}
/** "Tidy up": slides every box up as far as it can go, keeping the order and the gap. */
function tidyFree(m: FreeMap, gap: number, W: number): FreeMap {
  const ps = toPx(m, W).sort((a, b) => a.y - b.y || a.x - b.x), placed: Px[] = [];
  for (const o of ps) { o.y = 0; dropBelow(o, placed, gap); }
  return toMap(ps, W);
}
/** Compact view (outside edit mode): in the saved order every box takes the highest free spot, widens into unused
 *  room beside it, and the last box of a column reaches the common bottom line. No holes, nothing touches. */
function packFree(m: FreeMap, gap: number, W: number): FreeMap {
  const placed: Px[] = [];
  const across = (a: Px, b: Px) => a.x < b.x + b.w + gap - 1 && b.x < a.x + a.w + gap - 1;
  const beside = (a: Px, b: Px) => a.y < b.y + b.h + gap - 1 && b.y < a.y + a.h + gap - 1;
  for (const o of toPx(m, W).sort((a, b) => a.y - b.y || a.x - b.x)) {
    o.w = Math.min(o.w, W);
    const xs = [o.x, 0, W - o.w, ...placed.flatMap((p) => [p.x, p.x + p.w + gap])].filter((x) => x >= -1 && x + o.w <= W + 1);
    let best = { x: 0, y: Infinity };
    for (const x of xs) {
      const y = placed.reduce((n, p) => (across({ ...o, x }, p) ? Math.max(n, p.y + p.h + gap) : n), 0);
      if (y < best.y - 1 || (y < best.y + 1 && Math.abs(x - o.x) < Math.abs(best.x - o.x))) best = { x: Math.max(0, x), y };
    }
    o.x = best.x; o.y = best.y; placed.push(o);
  }
  for (const o of [...placed].sort((a, b) => a.x - b.x)) {
    const near = placed.filter((p) => p !== o && beside(o, p));
    const left = near.filter((p) => p.x + p.w <= o.x + 1).reduce((n, p) => Math.max(n, p.x + p.w + gap), 0);
    const right = near.filter((p) => p.x >= o.x + o.w - 1).reduce((n, p) => Math.min(n, p.x - gap), W);
    o.w = right - left; o.x = left;
  }
  const bottom = placed.reduce((n, p) => Math.max(n, p.y + p.h), 0);
  for (const o of placed) if (bottom - o.y - o.h <= 200 && !placed.some((p) => p !== o && p.y > o.y && across(o, p))) o.h = bottom - o.y;
  return toMap(placed, W);
}
/** Natural height of a box's content (what it needs without empty space), measured from its children. */
function contentHeight(el: HTMLElement): number {
  const r = zr(el), cs = getComputedStyle(el);
  let bottom = r.top;
  for (const c of Array.from(el.children) as HTMLElement[]) {
    if (c.classList.contains('fx-ui') || c.classList.contains('ed-chrome') || getComputedStyle(c).position === 'absolute') continue;
    bottom = Math.max(bottom, zr(c).bottom + (parseFloat(getComputedStyle(c).marginBottom) || 0));
  }
  return Math.ceil(bottom - r.top + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0) + el.scrollTop);
}
/** "Fit to content": every box shrinks to the height its content needs (never cut), then everything slides up. */
function fitFree(m: FreeMap, gap: number, W: number): FreeMap {
  const next: FreeMap = { ...m };
  for (const b of listBoxes()) {
    const k = next[b.key] ? b.key : next[b.alt] ? b.alt : null;
    if (!k) continue;
    const need = contentHeight(b.el);
    if (need > 0) next[k] = { ...next[k], h: Math.max(MIN_H, need), s: undefined };
  }
  return tidyFree(next, gap, W);
}
function geom(main: HTMLElement) {
  const cs = getComputedStyle(main), r = zr(main);
  const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
  return { ox: r.left + pl, oy: r.top + pt, W: Math.max(200, main.clientWidth - pl - pr) };
}
/** Top of the free area: below whatever still flows in the page (headers, the layouts bar…). */
function freeTop(main: HTMLElement, oy: number, gap: number) {
  let b = oy;
  for (const c of Array.from(main.children) as HTMLElement[]) {
    if (c.classList.contains('fx-abs') || c.offsetParent === null) continue;
    // a wrapper of free boxes (e.g. the Home grid) only counts with its own flowing children, not its (masonry) height
    if (c.querySelector('.fx-abs')) { for (const k of Array.from(c.children) as HTMLElement[]) { if (k.classList.contains('fx-abs') || k.classList.contains('fx-tail')) break; if (k.querySelector('.fx-abs') || k.offsetParent === null) continue; const r = zr(k); if (r.height > 1) b = Math.max(b, r.bottom); } continue; }
    const r = zr(c); if (r.height > 1) b = Math.max(b, r.bottom);
  }
  return b > oy ? b + gap : oy;
}
/** Snapshot of the page as it looks now, so switching to free placement moves nothing. */
function snapshotFree(): FreeMap {
  const main = document.querySelector<HTMLElement>('.main'); if (!main) return {};
  const g = geom(main), list = listBoxes().filter(({ el }) => el.offsetParent !== null);
  const rs = list.map(({ el, key }) => {
    const t = sizeTarget(el), r = zr(t);
    // the edit buttons row floats over the box in free placement, so it is not part of the box height
    const chrome = t.querySelector<HTMLElement>(':scope > .ed-chrome');
    return { key, r: { left: r.left, top: r.top, width: r.width, height: r.height - (chrome && getComputedStyle(chrome).position !== 'absolute' ? chrome.offsetHeight : 0) } };
  });
  if (!rs.length) return {};
  const minTop = Math.min(...rs.map((x) => x.r.top));
  const m: FreeMap = {};
  rs.forEach(({ key, r }) => { m[key] = { x: Math.max(0, (r.left - g.ox) / g.W), y: Math.max(0, r.top - minTop), w: Math.min(1, r.width / g.W), h: Math.max(MIN_H, r.height) }; });
  return m;
}
/** the screen as it looks now, boxes the user had sized in grid mode marked as sized */
function snapshotSized(boxes: Record<string, Box>): FreeMap {
  const m = snapshotFree();
  for (const { key, alt } of listBoxes()) { const b = savedFor(boxes, key, alt); if (m[key] && b && (b.w || b.h || b.mw || b.mh)) m[key].s = 1; }
  return m;
}
function clearFree(main: HTMLElement | null) {
  document.documentElement.classList.remove('fx-free-on');
  if (!main?.classList.contains('fx-free')) return;
  main.classList.remove('fx-free', 'fx-raw'); main.style.removeProperty('--fx-mh');
  main.querySelectorAll<HTMLElement>('.fx-abs, .fx-tail').forEach((t) => { t.classList.remove('fx-abs', 'fx-tail'); ['--fx-l', '--fx-t', '--fx-wd', '--fx-ht'].forEach((v) => t.style.removeProperty(v)); });
}
const setVar = (el: HTMLElement, k: string, v: string) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); };
/** natural height of a box that isn't in the saved map yet, measured once (never re-measured on every repaint: that made it jump) */
const NATURAL_H = new WeakMap<HTMLElement, number>();
function paintFree(main: HTMLElement, list: { el: HTMLElement; key: string; alt: string }[], saved: FreeMap, gap: number, raw: boolean) {
  const m = rekey(saved, list) as FreeMap;
  // owner (6 Dec 2026): outside the rule-less mode every box is exactly as tall as its content, on every screen (no saved fixed heights)
  if (!raw) for (const k of Object.keys(m)) if (m[k].s) m[k] = { ...m[k], s: undefined };
  main.classList.toggle('fx-raw', raw);
  document.documentElement.classList.add('fx-free-on');
  main.classList.add('fx-free');
  const items = list.map(({ el, key }) => ({ key, t: sizeTarget(el), hidden: el.classList.contains('fx-hide') && !document.documentElement.classList.contains('editing') }));
  const keep = new Set(items.map((i) => i.t));
  main.querySelectorAll<HTMLElement>('.fx-abs').forEach((t) => { if (!keep.has(t)) { t.classList.remove('fx-abs'); ['--fx-l', '--fx-t', '--fx-wd', '--fx-ht'].forEach((v) => t.style.removeProperty(v)); } });
  items.forEach(({ t }) => { if (!t.classList.contains('fx-abs')) t.classList.add('fx-abs'); });
  const g = geom(main), top0 = freeTop(main, g.oy, gap);
  // a box always grows to show all of its content, then anything it would touch moves down:
  // text is never cut at the glass rim and boxes never sit on top of each other
  let shown: FreeMap = { ...m };
  if (!raw && !document.body.classList.contains('fx-dragging')) { // never in the rule-less mode, nor while a box is being dragged
    for (const it of items.filter((i) => m[i.key] && !m[i.key].s && !i.hidden)) {
      const v = m[it.key];
      const box = it.t.matches('.glass') ? it.t : it.t.querySelector<HTMLElement>('.glass');
      // what the content really needs (its children), not scrollHeight: a 100%-high panel would grow a little on every paint
      const need = box ? contentHeight(box) - box.scrollTop + (box === it.t ? 0 : zr(box).top - zr(it.t).top) : 0;
      if (need > v.h + 1) shown[it.key] = { ...v, h: need };
    }
    // the top (hero) box hugs its content: no empty band inside it, and the boxes underneath move up with it
    for (const it of items.filter((i) => m[i.key] && !i.hidden && !m[i.key].s && i.t.matches('.cr-hero'))) {
      const v = m[it.key], need = contentHeight(it.t), cut = v.h - need;
      if (cut <= 1 || need < MIN_H) continue;
      shown[it.key] = { ...v, h: need };
      for (const k of Object.keys(shown)) if (k !== it.key && shown[k].y >= v.y + v.h - 1) shown[k] = { ...shown[k], y: shown[k].y - cut };
    }
    const live = Object.fromEntries(items.filter((i) => shown[i.key] && !i.hidden).map((i) => [i.key, shown[i.key]]));
    const g2 = Math.min(Math.max(gap, 10), 14);
    // a size the user chose is never changed: only push apart what would touch
    // view mode is always a tidy grid: widths snap to half / full columns (two columns on wide pages), then pack
    if (raw) shown = { ...shown, ...resolveFree(live, null, g2, g.W) };
    else {
      if (g.W < 760) for (const k of Object.keys(live)) live[k] = { ...live[k], x: 0, w: 1 }; // narrow page: one tidy column
      else for (const k of Object.keys(live)) { const v = live[k]; live[k] = { ...v, x: v.x < 0.25 ? 0 : 0.5, w: v.w * g.W < g.W * 0.62 ? (g.W - g2) / 2 / g.W : 1 }; if (live[k].w === 1) live[k].x = 0; }
      // every box takes exactly the height its content needs at the width it really gets: pack, measure, pack again
      const measure = (m: FreeMap) => Object.fromEntries(Object.entries(live).map(([k, v]) => {
        const t = items.find((i) => i.key === k)!.t;
        t.classList.add('fx-abs');
        setVar(t, '--fx-wd', `${Math.round(m[k].w * g.W)}px`); setVar(t, '--fx-ht', v.s ? `${v.h}px` : 'auto');
        return [k, { ...v, h: v.s ? v.h : Math.max(MIN_H, t.offsetHeight) }];
      }));
      let packed = packFree(measure(live), g2, g.W);
      packed = packFree(measure(packed), g2, g.W);
      // the second pack may have changed a width: measure once more and let anything too close move down
      const last = measure(packed);
      const fixed = Object.fromEntries(Object.entries(packed).map(([k, v]) => [k, { ...v, h: Math.max(v.h, last[k].h) }]));
      shown = { ...shown, ...resolveFree(fixed, null, g2, g.W) };
    }
  }
  let maxB = 0;
  Object.entries(shown).forEach(([k, v]) => { if (items.some((i) => i.key === k && !i.hidden)) maxB = Math.max(maxB, v.y + v.h); });
  for (const it of items) {
    let v = shown[it.key];
    it.t.classList.toggle('fx-sized', !!v?.s);
    setVar(it.t, '--fx-z', String(v?.z ?? 1));
    if (!v) { // a box that wasn't there when the layout was saved: full width, below everything (height measured once)
      let h = NATURAL_H.get(it.t);
      if (h === undefined) { setVar(it.t, '--fx-wd', `${g.W}px`); setVar(it.t, '--fx-ht', 'auto'); h = Math.max(MIN_H, it.t.offsetHeight); NATURAL_H.set(it.t, h); }
      setVar(it.t, '--fx-wd', `${g.W}px`);
      const box = it.t.matches('.glass') ? it.t : it.t.querySelector<HTMLElement>('.glass');
      if (box && !document.body.classList.contains('fx-dragging')) h = Math.max(h, contentHeight(box) - box.scrollTop); // all of its content
      v = { x: 0, y: maxB ? maxB + gap : 0, w: 1, h };
      maxB = v.y + v.h;
    }
    const op = (it.t.offsetParent as HTMLElement | null) ?? main, opr = zr(op);
    const px = (n: number) => `${Math.round(n)}px`; // whole pixels: no sub-pixel drift between repaints
    setVar(it.t, '--fx-l', px(g.ox + v.x * g.W - (opr.left + op.clientLeft)));
    setVar(it.t, '--fx-t', px(top0 + v.y - (opr.top + op.clientTop)));
    setVar(it.t, '--fx-wd', px(Math.max(40, v.w * g.W)));
    setVar(it.t, '--fx-ht', px(Math.max(32, v.h)));
  }
  // flowing items after the free boxes inside their wrapper (e.g. Home's "add a box" card) go below the last box
  const tails: HTMLElement[] = [];
  for (const w of Array.from(main.children) as HTMLElement[]) {
    if (w.classList.contains('fx-abs') || !w.querySelector(':scope > .fx-abs')) continue;
    let after = false;
    for (const k of Array.from(w.children) as HTMLElement[]) { if (k.classList.contains('fx-abs')) { after = true; continue; } if (after && !k.querySelector('.fx-abs')) tails.push(k); }
  }
  main.querySelectorAll<HTMLElement>('.fx-tail').forEach((t) => { if (!tails.includes(t)) { t.classList.remove('fx-tail'); ['--fx-l', '--fx-t', '--fx-wd'].forEach((v) => t.style.removeProperty(v)); } });
  for (const t of tails) {
    t.classList.add('fx-tail');
    const op = (t.offsetParent as HTMLElement | null) ?? main, opr = zr(op);
    setVar(t, '--fx-l', `${Math.round(g.ox - (opr.left + op.clientLeft))}px`); setVar(t, '--fx-wd', `${Math.round(g.W)}px`);
    setVar(t, '--fx-t', `${Math.round(top0 + maxB + gap - (opr.top + op.clientTop))}px`);
    maxB += gap + t.offsetHeight;
  }
  // while editing there is extra room below, so a box can always be pulled further down
  const room = document.documentElement.classList.contains('editing') ? 360 : 32;
  setVar(main, '--fx-mh', `${Math.round(top0 - g.oy + maxB + room)}px`);
}

/** Kabukta bir kez: kayıtlı ad, gizleme ve kutu ayarlarını DOM'a uygular (React'a dokunmadan; değişiklikleri izler). */
export function useFreeformEngine() {
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const loc = useLocation();
  const rk = routeKey(loc.pathname);
  const ref = useRef({ ui, rk });
  ref.current = { ui, rk };
  const sig = JSON.stringify([ui.renames, ui.hidden_ui, ui.boxes?.[rk], ui.free_layout?.[freeKey(rk)], ui.layout_mode?.[freeKey(rk)], ui.free_gap]);
  const run = useCallback(() => {
    const { ui: u, rk: r } = ref.current;
    const renames = u.renames ?? {}, hidden = new Set(u.hidden_ui ?? []);
    document.querySelectorAll<HTMLElement>(TEXT_SEL).forEach((el) => {
      if (el.closest('.cmenu, .fx-ui, textarea, input, select')) return;
      const user = !!el.closest(USER_DATA);
      for (const n of own(el)) {
        const orig = user ? null : applyText(n, renames);
        if (orig && el.closest('.main')) { const it = el.closest('button, a, .btn') as HTMLElement | null; if (it) it.classList.toggle('fx-hide', hidden.has(`${r.slice(4)}|${orig}`)); }
      }
    });
    const boxes = u.boxes?.[r] ?? {};
    const list = listBoxes();
    const fk = freeKey(r);
    const mode = modeOf(u, r);
    const free = mode === 'grid' ? undefined : LIVE_FREE?.key === fk ? LIVE_FREE.map : u.free_layout?.[fk];
    document.documentElement.classList.toggle('lm-grid', mode === 'grid');
    const main = document.querySelector<HTMLElement>('.main');
    if (free && main) {
      // free placement: size and position come from the free map; only "hide" (and phone height) from the box prefs
      list.forEach(({ el, key, alt }) => paintBox(el, savedFor(boxes, key, alt)?.hide ? { hide: true } : undefined));
      paintFree(main, list, free, u.free_gap ?? GAP_DEFAULT, mode === 'raw' && document.documentElement.classList.contains('editing'));
    } else {
      clearFree(main);
      list.forEach(({ el, key, alt }) => paintBox(el, LIVE.get(el) ?? savedFor(boxes, key, alt)));
    }
  }, []);
  repaint = run;
  const { on: editing } = useEditMode();
  // before paint (layout effect + direct run from the observers): boxes never show in the wrong place for a frame
  useLayoutEffect(() => {
    const root = document.querySelector('.cb-stage') ?? document.body;
    // ignore changes inside the edit overlay itself (its size label updates every frame while resizing)
    const DECOR = '.fx-ui, .pf-root, .cr-hero .hero-art, .ha-arch, .cr-deco, .toast, .toasts, .cr-clock, time';
    const isDecor = (n: Node) => { const e = n.nodeType === 1 ? (n as Element) : n.parentElement; return !!e?.closest?.(DECOR); };
    let ro: ResizeObserver | null = null;
    const seen = new WeakSet<Element>();
    const watch = () => { const m = document.querySelector('.cb-right .main'); if (!m || !ro) return; for (const e of [m, ...Array.from(m.children)]) if (!seen.has(e)) { seen.add(e); ro.observe(e); } };
    const paint = () => { run(); watch(); obs.takeRecords(); };
    const obs = new MutationObserver((recs) => { if (recs.some((m) => !isDecor(m.target))) paint(); });
    let raf = 0;
    const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
    ro = new ResizeObserver(sched);
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', sched);
    paint();
    void document.fonts?.ready.then(sched); // late web fonts make titles taller
    const late = window.setTimeout(sched, 1200);
    return () => { window.clearTimeout(late); obs.disconnect(); ro?.disconnect(); window.removeEventListener('resize', sched); cancelAnimationFrame(raf); };
  }, [run, sig, rk, editing]);
}

export function useFreeActions() {
  const write = usePrefsWriter();
  const loc = useLocation();
  const rk = routeKey(loc.pathname);
  return {
    rk,
    setBox: (key: string, b: Box | null) => write((u) => { const all = { ...(u.boxes ?? {}) }; const m = { ...(all[rk] ?? {}) }; if (b) m[key] = b; else delete m[key]; all[rk] = m; return { ...u, boxes: all }; }),
    rename: (orig: string, next: string) => write((u) => { const r = { ...(u.renames ?? {}) }; if (next.trim() && next.trim() !== orig) r[orig] = next.trim(); else delete r[orig]; return { ...u, renames: r }; }),
    toggleHide: (orig: string) => write((u) => { const k = `${rk.slice(4)}|${orig}`, h = u.hidden_ui ?? []; return { ...u, hidden_ui: h.includes(k) ? h.filter((x) => x !== k) : [...h, k] }; }),
    resetScreen: () => write((u) => { const all = { ...(u.boxes ?? {}) }; delete all[rk]; const fl = { ...(u.free_layout ?? {}) }, lm = { ...(u.layout_mode ?? {}) }; for (const c of ['d', 't', 'p']) { delete fl[`${rk}|${c}`]; delete lm[`${rk}|${c}`]; } return { ...u, boxes: all, free_layout: fl, layout_mode: lm, hidden_ui: (u.hidden_ui ?? []).filter((x) => !x.startsWith(`${rk}|`)) }; }),
    setFree: (m: FreeMap | null) => write((u) => { const fl = { ...(u.free_layout ?? {}) }; const k = freeKey(rk); if (m) fl[k] = m; else delete fl[k]; return { ...u, free_layout: fl }; }),
    setGap: (g: number) => write((u) => ({ ...u, free_gap: g })),
    /** switching keeps what is on screen; a saved arrangement is kept while the grid is in use */
    setMode: (mode: LayoutMode, ui: UiPrefs) => {
      const k = freeKey(rk), main = document.querySelector<HTMLElement>('.main');
      let map = ui.free_layout?.[k];
      // Free keeps exactly what is on screen now; Snap takes the screen when it has no arrangement of its own yet
      if (mode === 'raw' || (mode === 'snap' && !map)) {
        const now = snapshotSized(ui.boxes?.[rk] ?? {}), next: FreeMap = { ...map };
        for (const key of Object.keys(now)) next[key] = { ...next[key], ...now[key] };
        map = next;
      } else if (mode === 'snap' && map && main) map = resolveFree(map, null, ui.free_gap ?? GAP_DEFAULT, geom(main).W);
      write((u) => ({ ...u, free_layout: map ? { ...(u.free_layout ?? {}), [k]: map } : u.free_layout, layout_mode: { ...(u.layout_mode ?? {}), [k]: mode } }));
    },
  };
}

/** Edit mode: on every box a move handle, hide / rename / reset, and right, bottom and corner resize handles.
 *  Tablet & computer: free placement (move anywhere, resize freely, a minimum gap is always kept, edges snap to neighbours).
 *  Phone: one column, so only the height changes (order: the section's own drag handle). */
export function BoxOverlay() {
  const { on } = useEditMode();
  const loc = useLocation();
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const act = useFreeActions();
  const rk = routeKey(loc.pathname);
  const boxesRef = useRef<Record<string, Box>>({});
  boxesRef.current = ui.boxes?.[rk] ?? {};
  const freeRef = useRef<FreeMap | undefined>(undefined);
  freeRef.current = ui.free_layout?.[freeKey(rk)];
  const gap = ui.free_gap ?? GAP_DEFAULT;
  const mode = modeOf(ui, rk), raw = mode === 'raw', placing = mode !== 'grid';
  const [rects, setRects] = useState<{ key: string; alt: string; el: HTMLElement; title: string }[]>([]);
  const [ren, setRen] = useState<{ orig: string } | null>(null);
  const [live, setLive] = useState<{ key: string; w: number; h: number } | null>(null);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const ui_ = useRef<HTMLDivElement>(null);
  const frames = useRef(new Map<string, HTMLDivElement>());
  useEffect(() => {
    if (!on) { setRects([]); return; }
    let raf = 0, last = '';
    const loop = () => {
      const base = zr(ui_.current);
      const next = listBoxes().filter(({ el }) => zr(sizeTarget(el)).height > 16).map(({ el, key, alt }) => {
        const h = el.querySelector('h2, h1'); const tn = h ? own(h)[0] : null;
        return { key, alt, el, title: tn ? origOf(tn) : '' };
      });
      // the frames scroll with the page (same container), so only real size/position changes are written
      if (base) for (const { key, el } of next) {
        const f = frames.current.get(key); if (!f) continue;
        const r = zr(sizeTarget(el));
        setVar(f, 'left', `${Math.round(r.left - base.left)}px`); setVar(f, 'top', `${Math.round(r.top - base.top)}px`);
        setVar(f, 'width', `${Math.round(r.width)}px`); setVar(f, 'height', `${Math.round(r.height)}px`);
        setVar(f, 'visibility', 'visible');
        setVar(f, 'z-index', sizeTarget(el).style.getPropertyValue('--fx-z') || '1');
      }
      const sig = next.map((x) => `${x.key}|${x.title}`).join('/');
      if (sig !== last || next.some((x) => !x.el.isConnected)) { last = sig; setRects(next); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, loc.pathname]);
  if (!on) return null;

  /** Free placement drag — tablet & computer. mode: 'move', or the edges being pulled (l, r, t, b and corners).
   *  Pulling near the top/bottom of the page scrolls it; holding Alt/⌥ switches edge snapping off. */
  const startFree = (e: React.PointerEvent, key: string, mode: string) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const main = document.querySelector<HTMLElement>('.main'); if (!main) return;
    const scroller = main.closest<HTMLElement>('.cb-scroll');
    const fk = freeKey(rk);
    const list = listBoxes();
    const old: FreeMap = freeRef.current ? rekey(freeRef.current, list) : {}, now0 = snapshotFree();
    // rule-less mode keeps the saved places exactly; otherwise start from what is on screen
    const base: FreeMap = { ...old };
    for (const k of Object.keys(now0)) base[k] = raw && old[k] ? old[k] : { ...old[k], ...now0[k] };
    const minW = raw ? 40 : 80, minH = raw ? 32 : MIN_H;
    const top = Math.max(1, ...Object.values(base).map((v) => v.z ?? 1));
    if (!base[key]) {
      // a box added after the layout was saved: start from where it is now
      const now = snapshotFree(), painted = list.find((x) => x.key === key);
      if (!painted || !now[key]) return;
      const g0 = geom(main), r = zr(sizeTarget(painted.el));
      base[key] = { ...now[key], y: Math.max(0, r.top - freeTop(main, g0.oy, gap)) };
    }
    const g = geom(main), W = g.W;
    const b0 = { x: base[key].x * W, y: base[key].y, w: base[key].w * W, h: base[key].h };
    const onScreen = new Set(list.map((x) => x.key));
    const others = Object.entries(base).filter(([k]) => k !== key && onScreen.has(k)).map(([, v]) => ({ x: v.x * W, y: v.y, w: v.w * W, h: v.h }));
    const xs = [0, W / 2, W, ...others.flatMap((o) => [o.x, o.x + o.w, o.x - gap, o.x + o.w + gap])];
    const ys = [0, ...others.flatMap((o) => [o.y, o.y + o.h, o.y + o.h + gap, o.y - gap])];
    const SNAP = 6;
    const near = (v: number, l: number[], free: boolean) => { if (free) return null; let best = v, d = SNAP + 1; for (const c of l) { const dd = Math.abs(c - v); if (dd < d) { d = dd; best = c; } } return d <= SNAP ? best : null; };
    const clampN = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
    const sx = (e.clientX / zk()), sy = (e.clientY / zk()), st = scroller?.scrollTop ?? 0;
    let moved = false, raf = 0, auto = 0, curMap = base, last = { x: sx, y: sy, alt: e.altKey };
    const apply = () => {
      const dx = last.x - sx, dy = last.y - sy + (scroller ? scroller.scrollTop - st : 0);
      const r = { ...b0 };
      const gx: number[] = [], gy: number[] = [];
      const free = last.alt || raw;
      const sn = (v: number) => Math.round(v / 2) * 2;
      if (mode === 'move') {
        r.x = b0.x + dx; r.y = b0.y + dy;
        const sl = near(r.x, xs, free), sr = near(r.x + r.w, xs, free);
        if (sl !== null) { r.x = sl; gx.push(sl); } else if (sr !== null) { r.x = sr - r.w; gx.push(sr); } else r.x = sn(r.x);
        const t1 = near(r.y, ys, free), t2 = near(r.y + r.h, ys, free);
        if (t1 !== null) { r.y = t1; gy.push(t1); } else if (t2 !== null) { r.y = t2 - r.h; gy.push(t2); } else r.y = sn(r.y);
        r.x = clampN(r.x, 0, W - r.w); r.y = Math.max(0, r.y);
      } else {
        const right = b0.x + b0.w, bottom = b0.y + b0.h;
        if (mode.includes('r')) { const v = right + dx, s2 = near(v, xs, free); if (s2 !== null) gx.push(s2); r.w = clampN((s2 ?? sn(v)) - b0.x, minW, W - b0.x); }
        if (mode.includes('l')) { const v = b0.x + dx, s2 = near(v, xs, free); if (s2 !== null) gx.push(s2); r.x = clampN(s2 ?? sn(v), 0, right - minW); r.w = right - r.x; }
        if (mode.includes('b')) { const v = bottom + dy, s2 = near(v, ys, free); if (s2 !== null) gy.push(s2); r.h = Math.max(minH, (s2 ?? sn(v)) - b0.y); }
        if (mode.includes('t')) { const v = b0.y + dy, s2 = near(v, ys, free); if (s2 !== null) gy.push(s2); r.y = clampN(s2 ?? sn(v), 0, bottom - minH); r.h = bottom - r.y; }
      }
      const nx: FreeMap = { ...base, [key]: { ...base[key], x: r.x / W, y: r.y, w: r.w / W, h: r.h, s: mode === 'move' ? base[key].s : 1, z: raw ? top + 1 : base[key].z } };
      curMap = raw ? nx : mode === 'move' ? flowFree(nx, gap, W) : resolveFree(nx, key, gap, W);
      LIVE_FREE = { key: fk, map: curMap };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        repaint();
        const gg = geom(main), top0 = freeTop(main, gg.oy, gap), o = zr(ui_.current);
        if (o) setGuides({ x: gx.map((v) => gg.ox + v - o.left), y: gy.map((v) => top0 + v - o.top) });
        setLive({ key, w: Math.round(r.w), h: Math.round(r.h) });
      });
    };
    const autoScroll = () => {
      if (moved && scroller) {
        const b = zr(scroller), EDGE = 70;
        const v = last.y > b.bottom - EDGE ? Math.min(1, (last.y - (b.bottom - EDGE)) / EDGE) : last.y < b.top + EDGE ? -Math.min(1, (b.top + EDGE - last.y) / EDGE) : 0;
        if (v) { const before = scroller.scrollTop; scroller.scrollBy({ top: v * 14, behavior: 'instant' as ScrollBehavior }); if (scroller.scrollTop !== before) apply(); }
      }
      auto = requestAnimationFrame(autoScroll);
    };
    document.body.classList.add('fx-dragging');
    sizeTarget(list.find((x) => x.key === key)!.el).classList.add('fx-active');
    const mv = (ev: PointerEvent) => {
      last = { x: (ev.clientX / zk()), y: (ev.clientY / zk()), alt: ev.altKey };
      if (!moved && Math.abs((ev.clientX / zk()) - sx) < 3 && Math.abs((ev.clientY / zk()) - sy) < 3) return;
      moved = true;
      apply();
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      document.body.classList.remove('fx-dragging'); document.querySelectorAll('.fx-active').forEach((n) => n.classList.remove('fx-active'));
      cancelAnimationFrame(raf); cancelAnimationFrame(auto); setLive(null); setGuides({ x: [], y: [] });
      if (moved) { act.setFree(curMap); }
      requestAnimationFrame(() => requestAnimationFrame(() => { if (LIVE_FREE?.key === fk) LIVE_FREE = null; }));
    };
    auto = requestAnimationFrame(autoScroll);
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  /** Grid mode: the box stays in its row; width and height follow the pointer. Phones keep their own sizes. */
  const startGrid = (e: React.PointerEvent, key: string, el: HTMLElement, edge: 'r' | 'b' | 'br') => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const t = sizeTarget(el), r = zr(t), phone = !desk();
    const sx = e.clientX / zk(), sy = e.clientY / zk(), cur: Box = { ...(boxesRef.current[key] ?? {}) };
    delete cur.x; delete cur.y;
    let moved = false, raf = 0;
    document.body.classList.add('fx-dragging');
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX / zk() - sx, dy = ev.clientY / zk() - sy;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;
      if (edge !== 'b') cur[phone ? 'mw' : 'w'] = Math.max(80, snap(r.width + dx));
      if (edge !== 'r') cur[phone ? 'mh' : 'h'] = Math.max(48, snap(r.height + dy));
      LIVE.set(el, { ...cur });
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { paintBox(el, cur); const nr = zr(t); setLive({ key, w: Math.round(nr.width), h: Math.round(nr.height) }); });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      document.body.classList.remove('fx-dragging'); cancelAnimationFrame(raf); setLive(null);
      if (moved) act.setBox(key, cur);
      requestAnimationFrame(() => LIVE.delete(el));
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <div className="fx-ui" ref={ui_}>
      {guides.x.map((x, i) => <span key={`gx${i}`} className="fx-guide fx-guide-v" style={{ left: x }} />)}
      {guides.y.map((y, i) => <span key={`gy${i}`} className="fx-guide fx-guide-h" style={{ top: y }} />)}
      {rects.map(({ key, alt, el, title }) => {
        const b = savedFor(boxesRef.current, key, alt) ?? {};
        const sortable = !!el.closest('.ed-item.ed-on');
        const isCanvas = el.classList.contains('cv-item');
        const sized = !placing && !!(b.w || b.h || b.mw || b.mh);
        const pull = (edge: string) => (e: React.PointerEvent) => (placing ? startFree(e, key, edge) : startGrid(e, key, el, edge as 'r' | 'b' | 'br'));
        return (
          <div key={key} ref={(n) => { if (n) frames.current.set(key, n); else frames.current.delete(key); }} data-sized={sized || undefined} className={`fx-box fx-wide${b.hide ? ' off' : ''}${sortable ? ' fx-in-sort' : ''}`}>
            <div className="fx-bar">
              {placing && <button type="button" className="fx-b fx-grip" aria-label={`Move ${title || 'box'}`} title="Drag to move anywhere" onPointerDown={(e) => startFree(e, key, 'move')}><Move size={14} /></button>}
              {!sortable && !isCanvas && <button type="button" className="fx-b" aria-label={b.hide ? 'Show box' : 'Hide box'} title={b.hide ? 'Show' : 'Hide'} onClick={() => act.setBox(key, { ...b, hide: !b.hide })}>{b.hide ? <EyeOff size={14} /> : <Eye size={14} />}</button>}
              {!sortable && !isCanvas && title && <button type="button" className="fx-b" aria-label="Rename title" title="Rename" onClick={() => setRen({ orig: title })}><Pencil size={13} /></button>}
              {sized && <button type="button" className="fx-b" aria-label="Reset size" title="Reset size" onClick={() => act.setBox(key, b.hide ? { hide: true } : null)}><RotateCcw size={13} /></button>}
            </div>
            <span className="fx-rs fx-rs-r" title="Drag to change width" onPointerDown={pull('r')} />
            <span className="fx-rs fx-rs-b" title="Drag to change height" onPointerDown={pull('b')} />
            {placing && <span className="fx-rs fx-rs-l" title="Drag to change width" onPointerDown={pull('l')} />}
            {placing && <span className="fx-rs fx-rs-t" title="Drag to change height" onPointerDown={pull('t')} />}
            {placing && (['tl', 'tr', 'bl'] as const).map((c) => <span key={c} className={`fx-rs fx-rs-c fx-rs-${c}`} title="Drag the corner to resize freely" onPointerDown={pull(c)} />)}
            <span className="fx-rs fx-rs-c" title="Drag the corner to resize freely" onPointerDown={pull('br')} />
            {live?.key === key && <span className="fx-size">{live.w}×{live.h}</span>}
          </div>
        );
      })}
      {ren && <RenameDialog name={(ui.renames ?? {})[ren.orig] ?? ren.orig} onClose={() => setRen(null)} onSave={(n) => act.rename(ren.orig, n)} />}
    </div>
  );
}

const MODES = [
  ['grid', LayoutGrid, 'Grid', 'Boxes stay lined up. Drag the dots grip to reorder; drag an edge or corner to resize any box.'],
  ['snap', Magnet, 'Snap', 'Put any box anywhere, at any size. Others make room, edges line up, nothing overlaps.'],
  ['raw', Shapes, 'Free', 'No rules: any place, any size, boxes may overlap.'],
] as const;
/** Edit bar: the three layout modes with one line about the chosen one, plus the spacing tools of snap mode. */
export function FreeControls() {
  const { on } = useEditMode();
  const loc = useLocation();
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const act = useFreeActions();
  const rk = routeKey(loc.pathname);
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  if (!on) return null;
  const mode = modeOf(ui, rk);
  const free = ui.free_layout?.[freeKey(rk)];
  const gap = ui.free_gap ?? GAP_DEFAULT;
  const W = () => { const m = document.querySelector<HTMLElement>('.main'); return m ? geom(m).W : 1000; };
  const setGap = (g: number) => { act.setGap(g); if (free) act.setFree(resolveFree(free, null, g, W())); };
  return (
    <div className="fx-ctrl" role="group" aria-label="Layout">
      <div className="lm-seg" role="radiogroup" aria-label="Layout mode">
        {MODES.map(([id, I, label]) => <button key={id} type="button" role="radio" aria-checked={mode === id} className={mode === id ? 'on' : ''} onClick={() => act.setMode(id, ui)}><I size={16} />{label}</button>)}
      </div>
      <p className="lm-help">{MODES.find((m) => m[0] === mode)![3]}</p>
      {mode === 'snap' && free && (
        <>
          <button type="button" className="btn btn-glass btn-sm" onClick={() => act.setFree(fitFree(free, gap, W()))} title="Shrink every box to its content and close the gaps"><Minimize2 size={13} />Fit</button>
          <button type="button" className="btn btn-glass btn-sm" onClick={() => act.setFree(tidyFree(free, gap, W()))}><Rows3 size={13} />Tidy up</button>
          <label className="fx-gap" title="Space between boxes"><Space size={14} /><span>Spacing</span><input type="range" min={0} max={56} step={4} value={gap} onChange={(e) => setGap(Number(e.target.value))} aria-label="Minimum space between boxes" /> <b>{gap}px</b></label>
        </>
      )}
    </div>
  );
}
