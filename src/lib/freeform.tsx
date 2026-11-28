// Serbest düzen: her ekrandaki her kutu taşınabilir / istenen boyuta getirilebilir / gizlenebilir; her yazı (buton, başlık, menü…) yeniden adlandırılıp gizlenebilir.
// Tüm ayarlar profiles.ui_prefs'te (boxes, renames, hidden_ui) ve hesapla eşitlenir. Mobilde (≤760px) boyut/taşıma uygulanmaz (çakışma olmasın), ad ve gizleme geçerlidir.
import { useCallback, useEffect, useRef, useState } from 'react';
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
export function listBoxes(): { el: HTMLElement; key: string }[] {
  const seen = new Map<string, number>();
  const out: { el: HTMLElement; key: string }[] = [];
  document.querySelectorAll<HTMLElement>('.main .glass.panel, .main .hero, .main .cv-item').forEach((el, i) => {
    if (el.dataset.fxKey) { out.push({ el, key: el.dataset.fxKey }); return; }
    // records (idea/project/opportunity cards) are data, not layout boxes
    if (el.parentElement?.closest('.glass.panel, .hero') || el.closest('.cb-clone') || el.parentElement?.closest('.cards, .page-cards')) return;
    const h = el.querySelector('h2, h1');
    const tn = h ? own(h)[0] : null;
    const title = (tn ? origOf(tn) : h?.textContent?.trim()) || `box${i}`;
    const n = seen.get(title) ?? 0; seen.set(title, n + 1);
    out.push({ el, key: n ? `${title}#${n}` : title });
  });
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
  if (t !== el) { el.classList.remove('fx-w', 'fx-h', 'fx-span'); el.style.removeProperty('--fx-w'); el.style.removeProperty('--fx-h'); el.style.removeProperty('--fx-span'); }
  const hh = wideNow ? b?.h : b?.mh;
  const useW = wideNow && !!b?.w, useH = !!hh;
  const g = useW ? gridInfo(t.parentElement) : null;
  t.classList.toggle('fx-span', !!g); t.classList.toggle('fx-w', useW && !g); t.classList.toggle('fx-h', useH);
  el.classList.remove('fx-m'); el.classList.toggle('fx-hide', !!b?.hide);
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
  const rs = list.map(({ el, key }) => ({ key, r: sizeTarget(el).getBoundingClientRect() }));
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
function paintFree(main: HTMLElement, list: { el: HTMLElement; key: string }[], m: FreeMap, gap: number) {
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
  setVar(main, '--fx-mh', `${Math.round(top0 - g.oy + maxB + 32)}px`);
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
      list.forEach(({ el, key }) => paintBox(el, boxes[key]?.hide ? { hide: true } : undefined));
      paintFree(main, list, free, u.free_gap ?? GAP_DEFAULT);
    } else {
      clearFree(main);
      list.forEach(({ el, key }) => paintBox(el, LIVE.get(el) ?? boxes[key]));
    }
  }, []);
  repaint = run;
  useEffect(() => {
    let raf = 0;
    const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { run(); obs.takeRecords(); }); };
    const root = document.querySelector('.cb-stage') ?? document.body;
    // ignore changes inside the edit overlay itself (its size label updates every frame while resizing)
    const DECOR = '.fx-ui, .cr-hero .hero-art, .ha-arch, .cr-deco, .toast, .toasts, .cr-clock, time';
    const isDecor = (n: Node) => { const e = n.nodeType === 1 ? (n as Element) : n.parentElement; return !!e?.closest?.(DECOR); };
    const obs = new MutationObserver((recs) => { if (recs.some((m) => !isDecor(m.target))) sched(); });
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', sched);
    sched();
    return () => { obs.disconnect(); window.removeEventListener('resize', sched); cancelAnimationFrame(raf); };
  }, [run, sig, rk]);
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
  const [rects, setRects] = useState<{ key: string; el: HTMLElement; r: DOMRect; title: string }[]>([]);
  const [ren, setRen] = useState<{ orig: string } | null>(null);
  const [live, setLive] = useState<{ key: string; w: number; h: number } | null>(null);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  useEffect(() => {
    if (!on) { setRects([]); return; }
    let raf = 0, last = '';
    const bound = () => document.querySelector('.cb-scroll')?.getBoundingClientRect();
    const loop = () => {
      const bb = bound();
      const next = listBoxes().map(({ el, key }) => {
        const r = sizeTarget(el).getBoundingClientRect();
        const h = el.querySelector('h2, h1'); const tn = h ? own(h)[0] : null;
        return { key, el, r, title: tn ? origOf(tn) : '' };
      }).filter((x) => bb && x.r.bottom > bb.top + 8 && x.r.top < bb.bottom - 8 && x.r.height > 16);
      const sig = next.map((x) => `${x.key}${Math.round(x.r.left)},${Math.round(x.r.top)},${Math.round(x.r.width)},${Math.round(x.r.height)}`).join('|');
      if (sig !== last) { last = sig; setRects(next); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, loc.pathname]);
  if (!on) return null;
  const isWide = wide();

  /** Free placement drag (move or resize) — tablet & computer. */
  const startFree = (e: React.PointerEvent, key: string, mode: 'move' | 'w' | 'h' | 'wh') => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const main = document.querySelector<HTMLElement>('.main'); if (!main) return;
    const fk = freeKey(rk);
    const base: FreeMap = { ...(freeRef.current ?? snapshotFree()) };
    if (!base[key]) return;
    const g = geom(main), W = g.W;
    const b0 = { x: base[key].x * W, y: base[key].y, w: base[key].w * W, h: base[key].h };
    const others = Object.entries(base).filter(([k]) => k !== key).map(([, v]) => ({ x: v.x * W, y: v.y, w: v.w * W, h: v.h }));
    const xs = [0, W, ...others.flatMap((o) => [o.x, o.x + o.w, o.x - gap, o.x + o.w + gap])];
    const ys = [0, ...others.flatMap((o) => [o.y, o.y + o.h, o.y + o.h + gap, o.y - gap])];
    const SNAP = 8;
    const near = (v: number, list: number[]) => { let best = v, d = SNAP + 1; for (const c of list) { const dd = Math.abs(c - v); if (dd < d) { d = dd; best = c; } } return d <= SNAP ? best : null; };
    const sx = e.clientX, sy = e.clientY;
    let moved = false, raf = 0, curMap = base;
    document.body.classList.add('fx-dragging');
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;
      const r = { ...b0 };
      const gx: number[] = [], gy: number[] = [];
      if (mode === 'move') {
        r.x = b0.x + dx; r.y = b0.y + dy;
        const sl = near(r.x, xs), sr = near(r.x + r.w, xs);
        if (sl !== null) { r.x = sl; gx.push(sl); } else if (sr !== null) { r.x = sr - r.w; gx.push(sr); } else r.x = Math.round(r.x / 4) * 4;
        const st = near(r.y, ys), sb = near(r.y + r.h, ys);
        if (st !== null) { r.y = st; gy.push(st); } else if (sb !== null) { r.y = sb - r.h; gy.push(sb); } else r.y = Math.round(r.y / 4) * 4;
        r.x = Math.min(Math.max(0, r.x), W - r.w); r.y = Math.max(0, r.y);
      } else {
        if (mode.includes('w')) { let w = b0.w + dx; const s2 = near(r.x + w, xs); if (s2 !== null) { w = s2 - r.x; gx.push(s2); } r.w = Math.min(W - r.x, Math.max(MIN_W, Math.round(w / 4) * 4)); }
        if (mode.includes('h')) { let h = b0.h + dy; const s2 = near(r.y + h, ys); if (s2 !== null) { h = s2 - r.y; gy.push(s2); } r.h = Math.max(MIN_H, Math.round(h / 4) * 4); }
      }
      curMap = resolveFree({ ...base, [key]: { x: r.x / W, y: r.y, w: r.w / W, h: r.h } }, key, gap, W);
      LIVE_FREE = { key: fk, map: curMap };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        repaint();
        const top0 = freeTop(main, g.oy, gap);
        setGuides({ x: gx.map((v) => g.ox + v), y: gy.map((v) => top0 + v) });
        setLive({ key, w: Math.round(r.w), h: Math.round(r.h) });
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointercancel', up);
      document.body.classList.remove('fx-dragging'); cancelAnimationFrame(raf); setLive(null); setGuides({ x: [], y: [] });
      if (moved) act.setFree(curMap);
      requestAnimationFrame(() => requestAnimationFrame(() => { if (LIVE_FREE?.key === fk) LIVE_FREE = null; }));
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', up, { once: true });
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
    <div className="fx-ui" aria-hidden={false}>
      {guides.x.map((x, i) => <span key={`gx${i}`} className="fx-guide fx-guide-v" style={{ left: x }} />)}
      {guides.y.map((y, i) => <span key={`gy${i}`} className="fx-guide fx-guide-h" style={{ top: y }} />)}
      {rects.map(({ key, el, r, title }) => {
        const b = boxesRef.current[key] ?? {};
        const sortable = !!el.closest('.ed-item.ed-on');
        const isCanvas = el.classList.contains('cv-item');
        const sized = isWide ? !!free?.[key] : !!b.mh;
        return (
          <div key={key} className={`fx-box${b.hide ? ' off' : ''}${sortable ? ' fx-in-sort' : ''}${isWide ? ' fx-wide' : ''}`} style={{ left: r.left, top: r.top, width: r.width, height: r.height }}>
            <div className="fx-bar">
              {isWide && <button type="button" className="fx-b fx-grip" aria-label={`Move ${title || 'box'}`} title="Drag to move anywhere" onPointerDown={(e) => startFree(e, key, 'move')}><Move size={14} /></button>}
              {!sortable && !isCanvas && <button type="button" className="fx-b" aria-label={b.hide ? 'Show box' : 'Hide box'} title={b.hide ? 'Show' : 'Hide'} onClick={() => act.setBox(key, { ...b, hide: !b.hide })}>{b.hide ? <EyeOff size={14} /> : <Eye size={14} />}</button>}
              {!sortable && !isCanvas && title && <button type="button" className="fx-b" aria-label="Rename title" title="Rename" onClick={() => setRen({ orig: title })}><Pencil size={13} /></button>}
              {!isWide && sized && <button type="button" className="fx-b" aria-label="Reset size" title="Reset size" onClick={() => { const n: Box = { ...b }; delete n.mh; act.setBox(key, n.w || n.h || n.hide ? n : null); }}><RotateCcw size={13} /></button>}
            </div>
            {isWide && <span className="fx-rs fx-rs-r" title="Drag to change width" onPointerDown={(e) => startFree(e, key, 'w')} />}
            <span className="fx-rs fx-rs-b" title="Drag to change height" onPointerDown={(e) => (isWide ? startFree(e, key, 'h') : startPhone(e, key, el))} />
            {isWide && <span className="fx-rs fx-rs-c" title="Drag the corner to resize freely" onPointerDown={(e) => startFree(e, key, 'wh')} />}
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
      <label className="fx-gap"><Space size={14} /> Spacing <input type="range" min={8} max={56} step={4} value={gap} onChange={(e) => setGap(Number(e.target.value))} aria-label="Minimum space between boxes" /> <b>{gap}px</b></label>
      {free && <button type="button" className="btn btn-glass btn-sm" onClick={() => act.setFree(tidyFree(free, gap, W()))}><Rows3 size={13} />Tidy up</button>}
      {free && <button type="button" className="btn btn-ghost btn-sm" onClick={() => act.setFree(null)}><LayoutGrid size={13} />Automatic layout</button>}
    </div>
  );
}
