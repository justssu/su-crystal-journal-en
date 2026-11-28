// Serbest düzen: her ekrandaki her kutu taşınabilir / istenen boyuta getirilebilir / gizlenebilir; her yazı (buton, başlık, menü…) yeniden adlandırılıp gizlenebilir.
// Tüm ayarlar profiles.ui_prefs'te (boxes, renames, hidden_ui) ve hesapla eşitlenir. Mobilde (≤760px) boyut/taşıma uygulanmaz (çakışma olmasın), ad ve gizleme geçerlidir.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Eye, EyeOff, Pencil, RotateCcw } from 'lucide-react';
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
export function origOf(n: Text) { const t = (n.nodeValue ?? '').trim(); return ORIG.get(n) && (t === ORIG.get(n) || t === APPLIED.get(n)) ? ORIG.get(n)! : t; }
export function renamableAt(target: EventTarget | null): { el: HTMLElement; node: Text; orig: string; interactive: HTMLElement | null } | null {
  const t = (target as HTMLElement | null)?.closest?.(TEXT_SEL) as HTMLElement | null;
  if (!t || t.closest(USER_DATA)) return null;
  const node = own(t)[0] ?? own(t.querySelector('span, b') ?? t)[0];
  if (!node) return null;
  return { el: t, node, orig: origOf(node), interactive: t.closest('button, a, .btn') as HTMLElement | null };
}

function applyText(node: Text, renames: Record<string, string>) {
  const cur = node.nodeValue ?? '', t = cur.trim();
  if (!t) return null;
  let orig = ORIG.get(node);
  if (orig === undefined || !(t === orig || t === APPLIED.get(node))) { orig = t; ORIG.set(node, t); APPLIED.delete(node); }
  const want = renames[orig];
  if (want && want !== t) { node.nodeValue = cur.replace(t, want); APPLIED.set(node, want); }
  else if (!want && t !== orig) { node.nodeValue = cur.replace(t, orig); APPLIED.delete(node); }
  return orig;
}

// ── Kutular ──
export function listBoxes(): { el: HTMLElement; key: string }[] {
  const seen = new Map<string, number>();
  const out: { el: HTMLElement; key: string }[] = [];
  document.querySelectorAll<HTMLElement>('.main .glass.panel, .main .hero').forEach((el, i) => {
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

/** Kabukta bir kez: kayıtlı ad, gizleme ve kutu ayarlarını DOM'a uygular (React'a dokunmadan; değişiklikleri izler). */
export function useFreeformEngine() {
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const loc = useLocation();
  const rk = routeKey(loc.pathname);
  const ref = useRef({ ui, rk });
  ref.current = { ui, rk };
  const sig = JSON.stringify([ui.renames, ui.hidden_ui, ui.boxes?.[rk]]);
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
    listBoxes().forEach(({ el, key }) => paintBox(el, LIVE.get(el) ?? boxes[key]));
  }, []);
  useEffect(() => {
    let raf = 0;
    const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { run(); obs.takeRecords(); }); };
    const root = document.querySelector('.cb-stage') ?? document.body;
    // ignore changes inside the edit overlay itself (its size label updates every frame while resizing)
    const obs = new MutationObserver((recs) => { if (recs.some((m) => !(m.target as Element).closest?.('.fx-ui') && !(m.target.parentElement?.closest('.fx-ui')))) sched(); });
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
    resetScreen: () => write((u) => { const all = { ...(u.boxes ?? {}) }; delete all[rk]; return { ...u, boxes: all, hidden_ui: (u.hidden_ui ?? []).filter((x) => !x.startsWith(`${rk}|`)) }; }),
  };
}

/** Düzenleme modunda her kutunun üstünde: taşı, gizle, adlandır, sıfırla ve sağ/alt/köşe boyut tutamaçları. */
export function BoxOverlay() {
  const { on } = useEditMode();
  const loc = useLocation();
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const act = useFreeActions();
  const boxesRef = useRef<Record<string, Box>>({});
  boxesRef.current = ui.boxes?.[routeKey(loc.pathname)] ?? {};
  const [rects, setRects] = useState<{ key: string; el: HTMLElement; r: DOMRect; title: string }[]>([]);
  const [ren, setRen] = useState<{ orig: string } | null>(null);
  const [live, setLive] = useState<{ key: string; w: number; h: number } | null>(null);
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
      }).filter((x) => bb && x.r.bottom > bb.top + 20 && x.r.top < bb.bottom - 20 && x.r.height > 20);
      const sig = next.map((x) => `${x.key}${Math.round(x.r.left)},${Math.round(x.r.top)},${Math.round(x.r.width)},${Math.round(x.r.height)}`).join('|');
      if (sig !== last) { last = sig; setRects(next); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, loc.pathname]);
  if (!on) return null;
  const isWide = wide();
  const start = (e: React.PointerEvent, key: string, el: HTMLElement, mode: 'w' | 'h' | 'wh') => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const t = sizeTarget(el);
    const r = t.getBoundingClientRect(), b0 = { ...(boxesRef.current[key] ?? {}) };
    const maxW = t.parentElement?.getBoundingClientRect().width ?? Infinity;
    const sx = e.clientX, sy = e.clientY, cur: Box = { ...b0 };
    delete cur.x; delete cur.y;
    const isWide = wide();
    let moved = false, raf = 0;
    document.body.classList.add('fx-dragging');
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;
      if (mode.includes('w') && isWide) cur.w = Math.min(maxW, Math.max(160, snap(r.width + dx)));
      if (mode.includes('h')) { const h = Math.max(80, snap(r.height + dy)); if (isWide) cur.h = h; else cur.mh = h; }
      LIVE.set(el, { ...cur });
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { paintBox(el, cur); const nr = t.getBoundingClientRect(); setLive({ key, w: Math.round(nr.width), h: Math.round(nr.height) }); });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointercancel', up);
      document.body.classList.remove('fx-dragging'); cancelAnimationFrame(raf); setLive(null);
      if (moved) { act.setBox(key, cur.w || cur.h || cur.mh || cur.hide ? cur : null); }
      requestAnimationFrame(() => LIVE.delete(el));
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', up, { once: true });
  };
  return (
    <div className="fx-ui" aria-hidden={false}>
      {rects.map(({ key, el, r, title }) => {
        const b = boxesRef.current[key] ?? {};
        // sections with their own edit bar (drag to reorder, hide, rename) only get the resize handles here
        const sortable = !!el.closest('.ed-item.ed-on');
        const sized = isWide ? !!(b.w || b.h) : !!b.mh;
        return (
          <div key={key} className={`fx-box${b.hide ? ' off' : ''}${sortable ? ' fx-in-sort' : ''}`} style={{ left: r.left, top: r.top, width: r.width, height: r.height }}>
            {(!sortable || sized) && (
              <div className="fx-bar">
                {!sortable && <button type="button" className="fx-b" aria-label={b.hide ? 'Show box' : 'Hide box'} title={b.hide ? 'Show' : 'Hide'} onClick={() => act.setBox(key, { ...b, hide: !b.hide })}>{b.hide ? <EyeOff size={14} /> : <Eye size={14} />}</button>}
                {!sortable && title && <button type="button" className="fx-b" aria-label="Rename title" title="Rename" onClick={() => setRen({ orig: title })}><Pencil size={13} /></button>}
                {sized && <button type="button" className="fx-b" aria-label="Reset size" title="Reset size" onClick={() => { const n: Box = { ...b }; delete n.x; delete n.y; if (isWide) { delete n.w; delete n.h; } else delete n.mh; act.setBox(key, n.w || n.h || n.mh || n.hide ? n : null); }}><RotateCcw size={13} /></button>}
              </div>
            )}
            {isWide && <span className="fx-rs fx-rs-r" title="Drag to change width" onPointerDown={(e) => start(e, key, el, 'w')} />}
            <span className="fx-rs fx-rs-b" title="Drag to change height" onPointerDown={(e) => start(e, key, el, 'h')} />
            {isWide && <span className="fx-rs fx-rs-c" title="Drag the corner to resize freely" onPointerDown={(e) => start(e, key, el, 'wh')} />}
            {live?.key === key && <span className="fx-size">{live.w}×{live.h}</span>}
          </div>
        );
      })}
      {ren && <RenameDialog name={(ui.renames ?? {})[ren.orig] ?? ren.orig} onClose={() => setRen(null)} onSave={(n) => act.rename(ren.orig, n)} />}
    </div>
  );
}
