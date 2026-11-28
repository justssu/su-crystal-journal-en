// Serbest düzen: her ekrandaki her kutu taşınabilir / istenen boyuta getirilebilir / gizlenebilir; her yazı (buton, başlık, menü…) yeniden adlandırılıp gizlenebilir.
// Tüm ayarlar profiles.ui_prefs'te (boxes, renames, hidden_ui) ve hesapla eşitlenir. Mobilde (≤760px) boyut/taşıma uygulanmaz (çakışma olmasın), ad ve gizleme geçerlidir.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Eye, EyeOff, LayoutGrid, Move, Pencil, RotateCcw, Rows3, Space } from 'lucide-react';
import { sourceText } from './i18n';
import { useProfile } from './data';
import { usePrefsWriter, type UiPrefs } from './ui';
import { RenameDialog, useEditMode } from './layout';

/** w/h = desktop & tablet size; mh = phone height (on phones everything is one column, so only height is adjustable). */
export interface Box { x?: number; y?: number; w?: number; h?: number; mh?: number; hide?: boolean }
export interface CanvasItem { id: string; kind: 'note' | 'link' | 'label'; x: number; y: number; w: number; h: number; text?: string; color?: string; href?: string; icon?: string }

export function routeKey(p: string) {
  const s = p.split('/').filter(Boolean);
  if (!s.length) return '/';
  if (s[0] === 'projects') return `/projects/${s[2] ?? (s[1] ? 'overview' : '')}`;
  if (s[0] === 'calendar') return `/calendar/${s[1] ?? 'month'}`;
  return `/${s[0]}`;
}
const wide = () => window.innerWidth > 760;
const snap = (n: number) => Math.round(n / 8) * 8;

// ── Yazı yeniden adlandırma (özgün metin → yeni metin) ──
const ORIG = new WeakMap<Text, string>();
const APPLIED = new WeakMap<Text, string>();
const TEXT_SEL = 'button, a, h1, h2, label, summary, .lbl, .tx, .btn';
const USER_DATA = '.task-row, .proj-card, .art-card, .opp-card, .page-card, .nft-card, .col-card, .block-row, .card, .qlinks, .pcard, .cr-proj, .cmenu, .fx-ui, textarea, input, select';
const own = (el: Element) => Array.from(el.childNodes).filter((n): n is Text => n.nodeType === 3 && !!n.nodeValue?.trim());
export function origOf(n: Text) { const shown = (n.nodeValue ?? '').trim(), t = sourceText(n); return ORIG.get(n) && (t === ORIG.get(n) || shown === APPLIED.get(n)) ? ORIG.get(n)! : t; }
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
  document.querySelectorAll<HTMLElement>('.main .glass.panel, .main .hero, .main .cv-item').forEach((el, i) => {
    if (el.closest('.cb-clone')) return;
    if (el.dataset.fxKey) { out.push({ el, key: el.dataset.fxKey, alt: el.dataset.fxKey }); return; }
    // records (idea/project/opportunity cards) are data, not layout boxes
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
export function sizeTarget(el: HTMLElement): HTMLElement {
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
export function spanFor(w: number, g: { cols: number; gap: number; colW: number }) {
  return Math.max(1, Math.min(g.cols, Math.round((w + g.gap) / (g.colW + g.gap))));
}
export function paintBox(el: HTMLElement, b: Box | undefined, wideNow = wide()) {
  const t = sizeTarget(el);
  if (t !== el && /\bfx-(w|h|span)\b/.test(el.className)) { el.classList.remove('fx-w', 'fx-h', 'fx-span'); el.style.removeProperty('--fx-w'); el.style.removeProperty('--fx-h'); el.style.removeProperty('--fx-span'); }
  const hh = wideNow ? b?.h : b?.mh;
  const useW = wideNow && !!b?.w, useH = !!hh;
  const g = useW ? gridInfo(t.parentElement) : null;
  t.classList.toggle('fx-span', !!g); t.classList.toggle('fx-w', useW && !g); t.classList.toggle('fx-h', useH);
  el.classList.toggle('fx-hide', !!b?.hide);
  if (g) t.style.setProperty('--fx-span', String(spanFor(b!.w!, g))); else t.style.removeProperty('--fx-span');
  if (useW && !g) t.style.setProperty('--fx-w', `${b!.w}px`); else t.style.removeProperty('--fx-w');
  if (useH) t.style.setProperty('--fx-h', `${hh}px`); else t.style.removeProperty('--fx-h');
  el.style.removeProperty('--fx-x'); el.style.removeProperty('--fx-y');
}
/** While a box is being resized (and until the saved prefs catch up) the engine paints this value, not the stored one. */
const LIVE = new Map<HTMLElement, Box>();

// ── Free placement (tablet & computer) ──
// Each screen can be switched to free placement: every box sits exactly where the user drops it (x and width as a share of the
// page width, y and height in px), and boxes never overlap: a minimum gap (default 24 px, adjustable) is always kept,
// boxes in the way are pushed down. Saved per screen and per device class (computer > 1100 px, tablet 761–1100 px).
export interface FreeItem { x: number; y: number; w: number; h: number }
export type FreeMap = Record<string, FreeItem>;
export const GAP_DEFAULT = 24, MIN_W = 120, MIN_H = 48;
export const freeKey = (rk: string) => `${rk}|${window.innerWidth > 1100 ? 'd' : 't'}`;
let LIVE_FREE: { key: string; map: FreeMap } | null = null;
let repaint: () => void = () => {};
interface Px { k: string; x: number; y: number; w: number; h: number }
const hit = (a: Px, b: Px, g: number) => a.x < b.x + b.w + g - 0.5 && b.x < a.x + a.w + g - 0.5 && a.y < b.y + b.h + g - 0.5 && b.y < a.y + a.h + g - 0.5;
const toPx = (m: FreeMap, W: number): Px[] => Object.entries(m).map(([k, v]) => ({ k, x: v.x * W, y: v.y, w: v.w * W, h: v.h }));
const toMap = (ps: Px[], W: number): FreeMap => Object.fromEntries(ps.map((p) => [p.k, { x: +(p.x / W).toFixed(4), y: Math.round(p.y), w: +(p.w / W).toFixed(4), h: Math.round(p.h) }]));
/** Keeps `fixed` where it is and pushes every box that comes too close further down (never sideways, never up). */
export function resolveFree(m: FreeMap, fixed: string | null, gap: number, W: number): FreeMap {
  const ps = toPx(m, W);
  const act = fixed ? ps.find((p) => p.k === fixed) : undefined;
  const placed: Px[] = act ? [act] : [];
  for (const o of ps.filter((p) => p !== act).sort((a, b) => a.y - b.y || a.x - b.x)) {
    for (let guard = 0, moved = true; moved && guard < 200; guard++) { moved = false; for (const p of placed) if (hit(o, p, gap)) { o.y = p.y + p.h + gap; moved = true; } }
    placed.push(o);
  }
  return toMap(ps, W);
}
/** "Tidy up": slides every box up as far as it can go, keeping the order and the gap. */
export function tidyFree(m: FreeMap, gap: number, W: number): FreeMap {
  const ps = toPx(m, W).sort((a, b) => a.y - b.y || a.x - b.x), placed: Px[] = [];
  for (const o of ps) {
    o.y = 0;
    for (let guard = 0, moved = true; moved && guard < 200; guard++) { moved = false; for (const p of placed) if (hit(o, p, gap)) { o.y = p.y + p.h + gap; moved = true; } }
    placed.push(o);
  }
  return toMap(ps, W);
}
function geom(main: HTMLElement) {
  const cs = getComputedStyle(main), r = main.getBoundingClientRect();
  const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
  return { ox: r.left + pl, oy: r.top + pt, W: Math.max(200, main.clientWidth - pl - pr) };
}
/** Top of the free area: below whatever still flows in the page (headers, the layouts bar…). */
function freeTop(main: HTMLElement, oy: number, gap: number) {
  let b = oy;
  for (const c of Array.from(main.children) as HTMLElement[]) {
    if (c.classList.contains('fx-abs') || c.offsetParent === null) continue;
    const r = c.getBoundingClientRect(); if (r.height > 1) b = Math.max(b, r.bottom);
  }
  return b > oy ? b + gap : oy;
}
/** Snapshot of the page as it looks now, so switching to free placement moves nothing. */
export function snapshotFree(): FreeMap {
  const main = document.querySelector<HTMLElement>('.main'); if (!main) return {};
  const g = geom(main), list = listBoxes().filter(({ el }) => el.offsetParent !== null);
  const rs = list.map(({ el, key }) => {
    const t = sizeTarget(el), r = t.getBoundingClientRect();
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
function clearFree(main: HTMLElement | null) {
  document.documentElement.classList.remove('fx-free-on');
  if (!main?.classList.contains('fx-free')) return;
  main.classList.remove('fx-free'); main.style.removeProperty('--fx-mh');
  main.querySelectorAll<HTMLElement>('.fx-abs').forEach((t) => { t.classList.remove('fx-abs'); ['--fx-l', '--fx-t', '--fx-wd', '--fx-ht'].forEach((v) => t.style.removeProperty(v)); });
}
const setVar = (el: HTMLElement, k: string, v: string) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); };
/** natural height of a box that isn't in the saved map yet, measured once (never re-measured on every repaint: that made it jump) */
const NATURAL_H = new WeakMap<HTMLElement, number>();
function paintFree(main: HTMLElement, list: { el: HTMLElement; key: string; alt: string }[], saved: FreeMap, gap: number) {
  const m = rekey(saved, list) as FreeMap;
  document.documentElement.classList.add('fx-free-on');
  main.classList.add('fx-free');
  const items = list.map(({ el, key }) => ({ key, t: sizeTarget(el), hidden: el.classList.contains('fx-hide') && !document.documentElement.classList.contains('editing') }));
  const keep = new Set(items.map((i) => i.t));
  main.querySelectorAll<HTMLElement>('.fx-abs').forEach((t) => { if (!keep.has(t)) { t.classList.remove('fx-abs'); ['--fx-l', '--fx-t', '--fx-wd', '--fx-ht'].forEach((v) => t.style.removeProperty(v)); } });
  items.forEach(({ t }) => { if (!t.classList.contains('fx-abs')) t.classList.add('fx-abs'); });
  const g = geom(main), top0 = freeTop(main, g.oy, gap);
  let maxB = 0;
  Object.entries(m).forEach(([k, v]) => { if (items.some((i) => i.key === k && !i.hidden)) maxB = Math.max(maxB, v.y + v.h); });
  for (const it of items) {
    let v = m[it.key];
    if (!v) { // a box that wasn't there when the layout was saved: full width, below everything (height measured once)
      let h = NATURAL_H.get(it.t);
      if (h === undefined) { setVar(it.t, '--fx-wd', `${g.W}px`); setVar(it.t, '--fx-ht', 'auto'); h = Math.max(MIN_H, it.t.offsetHeight); NATURAL_H.set(it.t, h); }
      v = { x: 0, y: maxB ? maxB + gap : 0, w: 1, h };
      maxB = v.y + v.h;
    }
    const op = (it.t.offsetParent as HTMLElement | null) ?? main, opr = op.getBoundingClientRect();
    const px = (n: number) => `${Math.round(n)}px`; // whole pixels: no sub-pixel drift between repaints
    setVar(it.t, '--fx-l', px(g.ox + v.x * g.W - (opr.left + op.clientLeft)));
    setVar(it.t, '--fx-t', px(top0 + v.y - (opr.top + op.clientTop)));
    setVar(it.t, '--fx-wd', px(Math.max(MIN_W, v.w * g.W)));
    setVar(it.t, '--fx-ht', px(Math.max(MIN_H, v.h)));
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
  const sig = JSON.stringify([ui.renames, ui.hidden_ui, ui.boxes?.[rk], ui.free_layout?.[`${rk}|d`], ui.free_layout?.[`${rk}|t`], ui.free_gap]);
  const run = useCallback(() => {
    const { ui: u, rk: r } = ref.current;
    const renames = u.renames ?? {}, hidden = new Set(u.hidden_ui ?? []);
    document.querySelectorAll<HTMLElement>(TEXT_SEL).forEach((el) => {
      if (el.closest('.cmenu, .fx-ui, textarea, input, select')) return;
      const user = !!el.closest(USER_DATA);
      for (const n of own(el)) {
        const orig = user ? null : applyText(n, renames);
        if (orig && el.closest('.main')) { const it = el.closest('button, a, .btn') as HTMLElement | null; if (it) it.classList.toggle('fx-hide', hidden.has(`${r}|${orig}`)); }
      }
    });
    const boxes = u.boxes?.[r] ?? {};
    const list = listBoxes();
    const fk = freeKey(r);
    const free = wide() ? (LIVE_FREE?.key === fk ? LIVE_FREE.map : u.free_layout?.[fk]) : undefined;
    const main = document.querySelector<HTMLElement>('.main');
    if (free && main) {
      // free placement: size and position come from the free map; only "hide" (and phone height) from the box prefs
      list.forEach(({ el, key, alt }) => paintBox(el, savedFor(boxes, key, alt)?.hide ? { hide: true } : undefined));
      paintFree(main, list, free, u.free_gap ?? GAP_DEFAULT);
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
    return () => { obs.disconnect(); ro?.disconnect(); window.removeEventListener('resize', sched); cancelAnimationFrame(raf); };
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
    toggleHide: (orig: string) => write((u) => { const k = `${rk}|${orig}`, h = u.hidden_ui ?? []; return { ...u, hidden_ui: h.includes(k) ? h.filter((x) => x !== k) : [...h, k] }; }),
    resetScreen: () => write((u) => { const all = { ...(u.boxes ?? {}) }; delete all[rk]; const fl = { ...(u.free_layout ?? {}) }; delete fl[`${rk}|d`]; delete fl[`${rk}|t`]; return { ...u, boxes: all, free_layout: fl, hidden_ui: (u.hidden_ui ?? []).filter((x) => !x.startsWith(`${rk}|`)) }; }),
    setFree: (m: FreeMap | null) => write((u) => { const fl = { ...(u.free_layout ?? {}) }; const k = freeKey(rk); if (m) fl[k] = m; else delete fl[k]; return { ...u, free_layout: fl }; }),
    setGap: (g: number) => write((u) => ({ ...u, free_gap: g })),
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
      const base = ui_.current?.getBoundingClientRect();
      const next = listBoxes().filter(({ el }) => sizeTarget(el).getBoundingClientRect().height > 16).map(({ el, key, alt }) => {
        const h = el.querySelector('h2, h1'); const tn = h ? own(h)[0] : null;
        return { key, alt, el, title: tn ? origOf(tn) : '' };
      });
      // the frames scroll with the page (same container), so only real size/position changes are written
      if (base) for (const { key, el } of next) {
        const f = frames.current.get(key); if (!f) continue;
        const r = sizeTarget(el).getBoundingClientRect();
        setVar(f, 'left', `${Math.round(r.left - base.left)}px`); setVar(f, 'top', `${Math.round(r.top - base.top)}px`);
        setVar(f, 'width', `${Math.round(r.width)}px`); setVar(f, 'height', `${Math.round(r.height)}px`);
        setVar(f, 'visibility', 'visible');
      }
      const sig = next.map((x) => `${x.key}|${x.title}`).join('/');
      if (sig !== last || next.some((x) => !x.el.isConnected)) { last = sig; setRects(next); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, loc.pathname]);
  if (!on) return null;
  const isWide = wide();

  /** Free placement drag — tablet & computer. mode: 'move', or the edges being pulled (l, r, t, b and corners).
   *  Pulling near the top/bottom of the page scrolls it; holding Alt/⌥ switches edge snapping off. */
  const startFree = (e: React.PointerEvent, key: string, mode: string) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const main = document.querySelector<HTMLElement>('.main'); if (!main) return;
    const scroller = main.closest<HTMLElement>('.cb-scroll');
    const fk = freeKey(rk);
    const list = listBoxes();
    const base: FreeMap = freeRef.current ? rekey(freeRef.current, list) : snapshotFree();
    if (!base[key]) {
      // a box added after the layout was saved: start from where it is now
      const now = snapshotFree(), painted = list.find((x) => x.key === key);
      if (!painted || !now[key]) return;
      const g0 = geom(main), r = sizeTarget(painted.el).getBoundingClientRect();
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
    const sx = e.clientX, sy = e.clientY, st = scroller?.scrollTop ?? 0;
    let moved = false, raf = 0, auto = 0, curMap = base, last = { x: sx, y: sy, alt: e.altKey };
    const apply = () => {
      const dx = last.x - sx, dy = last.y - sy + (scroller ? scroller.scrollTop - st : 0);
      const r = { ...b0 };
      const gx: number[] = [], gy: number[] = [];
      const free = last.alt;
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
        if (mode.includes('r')) { const v = right + dx, s2 = near(v, xs, free); if (s2 !== null) gx.push(s2); r.w = clampN((s2 ?? sn(v)) - b0.x, MIN_W, W - b0.x); }
        if (mode.includes('l')) { const v = b0.x + dx, s2 = near(v, xs, free); if (s2 !== null) gx.push(s2); r.x = clampN(s2 ?? sn(v), 0, right - MIN_W); r.w = right - r.x; }
        if (mode.includes('b')) { const v = bottom + dy, s2 = near(v, ys, free); if (s2 !== null) gy.push(s2); r.h = Math.max(MIN_H, (s2 ?? sn(v)) - b0.y); }
        if (mode.includes('t')) { const v = b0.y + dy, s2 = near(v, ys, free); if (s2 !== null) gy.push(s2); r.y = clampN(s2 ?? sn(v), 0, bottom - MIN_H); r.h = bottom - r.y; }
      }
      curMap = resolveFree({ ...base, [key]: { x: r.x / W, y: r.y, w: r.w / W, h: r.h } }, key, gap, W);
      LIVE_FREE = { key: fk, map: curMap };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        repaint();
        const gg = geom(main), top0 = freeTop(main, gg.oy, gap), o = ui_.current?.getBoundingClientRect();
        if (o) setGuides({ x: gx.map((v) => gg.ox + v - o.left), y: gy.map((v) => top0 + v - o.top) });
        setLive({ key, w: Math.round(r.w), h: Math.round(r.h) });
      });
    };
    const autoScroll = () => {
      if (moved && scroller) {
        const b = scroller.getBoundingClientRect(), EDGE = 70;
        const v = last.y > b.bottom - EDGE ? Math.min(1, (last.y - (b.bottom - EDGE)) / EDGE) : last.y < b.top + EDGE ? -Math.min(1, (b.top + EDGE - last.y) / EDGE) : 0;
        if (v) { const before = scroller.scrollTop; scroller.scrollBy({ top: v * 14, behavior: 'instant' as ScrollBehavior }); if (scroller.scrollTop !== before) apply(); }
      }
      auto = requestAnimationFrame(autoScroll);
    };
    document.body.classList.add('fx-dragging');
    sizeTarget(list.find((x) => x.key === key)!.el).classList.add('fx-active');
    const mv = (ev: PointerEvent) => {
      last = { x: ev.clientX, y: ev.clientY, alt: ev.altKey };
      if (!moved && Math.abs(ev.clientX - sx) < 3 && Math.abs(ev.clientY - sy) < 3) return;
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

  /** Phone: height only. */
  const startPhone = (e: React.PointerEvent, key: string, el: HTMLElement) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const t = sizeTarget(el);
    const r = t.getBoundingClientRect(), b0 = { ...(boxesRef.current[key] ?? {}) };
    const sy = e.clientY, cur: Box = { ...b0 };
    delete cur.x; delete cur.y;
    let moved = false, raf = 0;
    document.body.classList.add('fx-dragging');
    const mv = (ev: PointerEvent) => {
      const dy = ev.clientY - sy;
      if (!moved && Math.abs(dy) < 3) return;
      moved = true;
      cur.mh = Math.max(80, snap(r.height + dy));
      LIVE.set(el, { ...cur });
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { paintBox(el, cur); const nr = t.getBoundingClientRect(); setLive({ key, w: Math.round(nr.width), h: Math.round(nr.height) }); });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointercancel', up);
      document.body.classList.remove('fx-dragging'); cancelAnimationFrame(raf); setLive(null);
      if (moved) act.setBox(key, cur.w || cur.h || cur.mh || cur.hide ? cur : null);
      requestAnimationFrame(() => LIVE.delete(el));
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', up, { once: true });
  };

  const free = freeRef.current;
  return (
    <div className="fx-ui" ref={ui_}>
      {guides.x.map((x, i) => <span key={`gx${i}`} className="fx-guide fx-guide-v" style={{ left: x }} />)}
      {guides.y.map((y, i) => <span key={`gy${i}`} className="fx-guide fx-guide-h" style={{ top: y }} />)}
      {rects.map(({ key, alt, el, title }) => {
        const b = savedFor(boxesRef.current, key, alt) ?? {};
        const sortable = !!el.closest('.ed-item.ed-on');
        const isCanvas = el.classList.contains('cv-item');
        const sized = isWide ? !!free : !!b.mh;
        return (
          <div key={key} ref={(n) => { if (n) frames.current.set(key, n); else frames.current.delete(key); }} data-sized={sized || undefined} className={`fx-box${b.hide ? ' off' : ''}${sortable ? ' fx-in-sort' : ''}${isWide ? ' fx-wide' : ''}`}>
            <div className="fx-bar">
              {isWide && <button type="button" className="fx-b fx-grip" aria-label={`Move ${title || 'box'}`} title="Drag to move anywhere" onPointerDown={(e) => startFree(e, key, 'move')}><Move size={14} /></button>}
              {!sortable && !isCanvas && <button type="button" className="fx-b" aria-label={b.hide ? 'Show box' : 'Hide box'} title={b.hide ? 'Show' : 'Hide'} onClick={() => act.setBox(key, { ...b, hide: !b.hide })}>{b.hide ? <EyeOff size={14} /> : <Eye size={14} />}</button>}
              {!sortable && !isCanvas && title && <button type="button" className="fx-b" aria-label="Rename title" title="Rename" onClick={() => setRen({ orig: title })}><Pencil size={13} /></button>}
              {!isWide && sized && <button type="button" className="fx-b" aria-label="Reset size" title="Reset size" onClick={() => { const n: Box = { ...b }; delete n.mh; act.setBox(key, n.w || n.h || n.hide ? n : null); }}><RotateCcw size={13} /></button>}
            </div>
            {isWide && <span className="fx-rs fx-rs-r" title="Drag to change width" onPointerDown={(e) => startFree(e, key, 'r')} />}
            {isWide && <span className="fx-rs fx-rs-l" title="Drag to change width" onPointerDown={(e) => startFree(e, key, 'l')} />}
            {isWide && <span className="fx-rs fx-rs-t" title="Drag to change height" onPointerDown={(e) => startFree(e, key, 't')} />}
            <span className="fx-rs fx-rs-b" title="Drag to change height" onPointerDown={(e) => (isWide ? startFree(e, key, 'b') : startPhone(e, key, el))} />
            {isWide && (['tl', 'tr', 'bl'] as const).map((c) => <span key={c} className={`fx-rs fx-rs-c fx-rs-${c}`} title="Drag the corner to resize freely" onPointerDown={(e) => startFree(e, key, c)} />)}
            {isWide && <span className="fx-rs fx-rs-c" title="Drag the corner to resize freely" onPointerDown={(e) => startFree(e, key, 'br')} />}
            {live?.key === key && <span className="fx-size">{live.w}×{live.h}</span>}
          </div>
        );
      })}
      {ren && <RenameDialog name={(ui.renames ?? {})[ren.orig] ?? ren.orig} onClose={() => setRen(null)} onSave={(n) => act.rename(ren.orig, n)} />}
    </div>
  );
}

/** Edit bar extras for free placement (tablet & computer): spacing between boxes, tidy up, back to automatic layout. */
export function FreeControls() {
  const { on } = useEditMode();
  const loc = useLocation();
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const act = useFreeActions();
  const rk = routeKey(loc.pathname);
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  if (!on || !wide()) return null;
  const free = ui.free_layout?.[freeKey(rk)];
  const gap = ui.free_gap ?? GAP_DEFAULT;
  const W = () => { const m = document.querySelector<HTMLElement>('.main'); return m ? geom(m).W : 1000; };
  const setGap = (g: number) => { act.setGap(g); if (free) act.setFree(resolveFree(free, null, g, W())); };
  return (
    <div className="fx-ctrl" role="group" aria-label="Free placement">
      <span className="fx-ctrl-t"><Move size={14} /> {free ? 'Free placement on this screen' : 'Drag any box by its move handle to place it freely'}</span>
      <label className="fx-gap"><Space size={14} /> Spacing <input type="range" min={0} max={56} step={4} value={gap} onChange={(e) => setGap(Number(e.target.value))} aria-label="Minimum space between boxes" /> <b>{gap}px</b></label>
      {free && <button type="button" className="btn btn-glass btn-sm" onClick={() => act.setFree(tidyFree(free, gap, W()))}><Rows3 size={13} />Tidy up</button>}
      {free && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act.setFree(null)}><LayoutGrid size={13} />Automatic layout</button>}
    </div>
  );
}
