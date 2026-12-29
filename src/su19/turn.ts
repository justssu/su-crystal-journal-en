// Page turn: a real sheet folds over. The sheet carries its own glass page (copied from the live picture), its boxes and words;
// only its edge is cut along the fold, so nothing on it shimmers. The back of the sheet lets the page shine through, as thin paper does.
// Forward: the old page peels away to the left. Back: the previous page comes over from the left. Sub-pages (".turn-region") turn alone.
import { eni, boyu } from '../lib/ekran';
import { isActive, turnOrder } from '../crystal/Nav';
import { drawNow, dunyaResmi, freeze, hazirla, hot } from './engine';
import { page as pageSound } from './sound';

const off = () => {
  const c = document.documentElement.classList;
  return c.contains('simple') || matchMedia('(prefers-reduced-motion: reduce)').matches;
};
type Rect = { left: number; top: number; width: number; height: number };
type Snap = { paper: HTMLCanvasElement | null;  tpl: HTMLElement; scrollTop: number; dir: 1 | -1; region: { scope: string; rect: Rect } | null; from?: string };
let pending: Snap | null = null;
let running: (() => void) | null = null;
// a finger may hold the sheet: it follows the finger, and falls to the side it was let go on
type Grip = { dir: 1 | -1; p: number; on: boolean; go: boolean; live: boolean };
let grip: Grip | null = null, silent = false;
export const canTurn = () => !off();
const undoTurn = (from: string, top: number, then: () => void) => {
  silent = true; history.back(); const t0 = performance.now();
  const wait = () => { const pg = document.querySelector<HTMLElement>('.cb-right .cb-scroll'); if (performance.now() - t0 < 1500 && (location.pathname !== from || performance.now() - t0 < 160 || document.querySelector('.cb-right .cr-loading'))) { setTimeout(wait, 40); return; } silent = false; pg?.scrollTo({ top, behavior: 'instant' as ScrollBehavior }); drawNow(); then(); };
  setTimeout(wait, 40);
};
/** starts a turn that the finger leads; `open` changes the page */
export function gripTurn(dir: 1 | -1, open: () => void) {
  const from = location.pathname, top = document.querySelector('.cb-right .cb-scroll')?.scrollTop ?? 0, g: Grip = { dir, p: 0, on: true, go: false, live: false };
  running?.(); grip = g; open(); setTimeout(() => { if (grip === g) grip = null; }, 1500);
  return { move: (p: number) => { g.p = Math.max(0, Math.min(1, p)); }, drop: (go: boolean) => { if (!g.on) return; g.on = false; g.go = go; if (go) pageSound(0.6); else if (!g.live && location.pathname !== from) undoTurn(from, top, () => undefined); } };
}
let lastPath = location.pathname;
let lastIdx = (history.state as { idx?: number } | null)?.idx ?? 0;
const navOf = (path: string) => turnOrder().findIndex((n) => isActive(path, n));
const dateIn = (p: string) => p.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null;

/** Journal logic: a section further down the menu turns forward, one above turns back; the same section compares dates. */
function dirBetween(from: string, to: string, fallback: 1 | -1): 1 | -1 {
  const a = navOf(from), b = navOf(to);
  if (a >= 0 && b >= 0 && a !== b) return b > a ? 1 : -1;
  const da = dateIn(from), db = dateIn(to);
  if (da && db && da !== db) return db > da ? 1 : -1;
  return fallback;
}

/** The area that turns on its own when only the part of the address after its scope changes. */
function regionFor(from: string, to: string) {
  const reg = document.querySelector<HTMLElement>('.cb-right .turn-region[data-turn-scope]');
  const sc = reg?.dataset.turnScope;
  if (!reg || !sc) return null;
  const inScope = (p: string) => p === sc || p.startsWith(`${sc}/`);
  return inScope(from) && inScope(to) ? reg : null;
}
function regionDir(reg: HTMLElement, from: string, to: string, fallback: 1 | -1): 1 | -1 {
  const sc = reg.dataset.turnScope!, tabs = (reg.dataset.turnTabs ?? '').split(',').filter(Boolean);
  const seg = (p: string) => p.slice(sc.length + 1).split('/')[0] || tabs[0] || '';
  const a = tabs.indexOf(seg(from)), b = tabs.indexOf(seg(to));
  if (a >= 0 && b >= 0 && a !== b) return b > a ? 1 : -1;
  return dirBetween(from, to, fallback);
}

/** Non-interactive copy of an element; heavy content outside the screen is emptied. */
function prune(c: HTMLElement, src: HTMLElement, view: DOMRect) {
  const inputs = src.querySelectorAll<HTMLInputElement>('input, textarea, select');
  c.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((n, i) => { const s = inputs[i]; if (s && s.type !== 'file') { n.value = s.value; if (n.tagName === 'TEXTAREA') n.textContent = s.value; else n.setAttribute('value', s.value); } });
  const sel = 'img, .plan-row, .task-row, .card, .block-row, .glass.panel, .tg-item';
  const real = src.querySelectorAll<HTMLElement>(sel);
  c.querySelectorAll<HTMLElement>(sel).forEach((n, i) => {
    const r = real[i]?.getBoundingClientRect();
    if (r && r.height > 0 && (r.top > view.bottom + 60 || r.bottom < view.top - 60)) { n.style.width = `${r.width}px`; n.style.height = `${r.height}px`; n.style.visibility = 'hidden'; n.innerHTML = ''; n.removeAttribute('src'); }
  });
  c.removeAttribute('data-glass');
  c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  c.querySelectorAll('.cr-hero[data-glass]').forEach((n) => n.classList.add('css-glass'));
  c.querySelectorAll('[data-glass]').forEach((n) => n.removeAttribute('data-glass'));
  c.querySelectorAll('[data-fx-key]').forEach((n) => n.removeAttribute('data-fx-key'));
  c.querySelectorAll('.cb-corner, .fx-ui, .ed-chrome').forEach((n) => n.remove());
  // glass and paint are pictures already: copy their pixels, so the sheet carries its own boxes
  const cvs = src.querySelectorAll('canvas'); c.querySelectorAll('canvas').forEach((n, i) => { const a = cvs[i]; if (!a?.width) return; if (a.hasAttribute('data-yedek')) { n.remove(); return; } n.style.opacity = '1'; n.width = a.width; n.height = a.height; n.getContext('2d')?.drawImage(a, 0, 0); });
  c.querySelectorAll('video, iframe, audio').forEach((n) => { const d = document.createElement('div'); d.className = n.className; (d as HTMLElement).style.cssText = (n as HTMLElement).style.cssText; n.replaceWith(d); });
  c.setAttribute('aria-hidden', 'true');
  c.setAttribute('inert', '');
  return c;
}
function cloneHost(host: HTMLElement) {
  const c = prune(host.cloneNode(true) as HTMLElement, host, host.getBoundingClientRect());
  c.removeAttribute('style');
  // it keeps the live page's classes so every layout rule still applies; only its position is its own
  c.classList.add('cb-clone');
  c.querySelector('.cb-scroll')?.classList.add('cb-clone-scroll');
  return c;
}
function cloneRegion(reg: HTMLElement) {
  const scroller = document.querySelector<HTMLElement>('.cb-right .cb-scroll');
  const view = scroller?.getBoundingClientRect() ?? reg.getBoundingClientRect();
  const c = prune(reg.cloneNode(true) as HTMLElement, reg, view);
  c.classList.add('pf-region-clone');
  c.style.width = `${reg.getBoundingClientRect().width}px`;
  return c;
}
/** CSS zoom in effect on an element (the computer notebook is drawn at one zoomed scale): screen px per own px. */
const zoomOf = (e: HTMLElement) => (e as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? (e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 1);
const rectOf = (el: Element): Rect => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };

/** the empty glass page behind an area, as it looks right now */
function paperOf(r: Rect): HTMLCanvasElement | null {
  const w = dunyaResmi(); if (!w?.width) return null;
  const k = w.width / eni(), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(r.width * k)); c.height = Math.max(1, Math.round(r.height * k)); c.className = 'pf-paper';
  c.getContext('2d')!.drawImage(w, r.left * k, r.top * k, r.width * k, r.height * k, 0, 0, c.width, c.height); return c;
}
const copyOf = (a: HTMLCanvasElement | null) => { if (!a) return null; const c = document.createElement('canvas'); c.width = a.width; c.height = a.height; c.className = a.className; c.getContext('2d')!.drawImage(a, 0, 0); return c; };

function snapshot(from: string, to: string, fallback: 1 | -1) {
  if (off()) return;
  running?.();
  const reg = regionFor(from, to);
  if (reg) {
    const r = rectOf(reg);
    if (r.height < 40) return;
    pending = { paper: null, tpl: cloneRegion(reg), scrollTop: 0, dir: regionDir(reg, from, to, fallback), region: { scope: reg.dataset.turnScope!, rect: r } };
    return;
  }
  const page = document.querySelector<HTMLElement>('.cb-right .cb-scroll');
  const host = document.querySelector<HTMLElement>('.cb-right');
  if (!page || !host) return;
  pending = { paper: paperOf(rectOf(host)), tpl: cloneHost(host), scrollTop: page.scrollTop, dir: grip?.dir ?? dirBetween(from, to, fallback), region: null, from };
}

/** Wrap history: the copy is taken before the router calls pushState. Installed once. */
export function installPageTurn() {
  const push = history.pushState.bind(history);
  history.pushState = (data: unknown, unused: string, url?: string | URL | null) => {
    if (url != null) {
      const next = new URL(String(url), location.href).pathname;
      if (next !== lastPath) { snapshot(lastPath, next, 1); lastPath = next; }
    }
    lastIdx = (data as { idx?: number } | null)?.idx ?? lastIdx + 1;
    push(data, unused, url);
  };
  addEventListener('popstate', () => {
    const idx = (history.state as { idx?: number } | null)?.idx ?? lastIdx - 1;
    const dir: 1 | -1 = idx > lastIdx ? 1 : -1;
    lastIdx = idx;
    if (silent) { lastPath = location.pathname; pending = null; return; }
    // browser back / forward: the direction always follows history (back = left → right)
    if (location.pathname !== lastPath) { const from = lastPath; lastPath = location.pathname; snapshot(from, lastPath, dir); if (pending) pending.dir = dir; }
  });
}

// ── the fold ──
const el = (cls: string, parent: Element, css = '') => { const d = document.createElement('div'); d.className = cls; if (css) d.style.cssText = css; parent.appendChild(d); return d; };
/** Smooth physical timing: the sheet lifts slowly, travels, then settles (no snap at either end). */
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) * 0.82 + t * 0.18;

type Frame = { mx: number; my: number; a: number; s: number; p: number };
type Fold = { warm: (p: number) => void; play: (onDone: () => void, g?: Grip | null) => void; stop: () => void };
/** One fold state for animation time t (0…1). */
function frameAt(W: number, H: number, dir: 1 | -1, t: number): Frame {
  const e = ease(Math.min(1, Math.max(0, t)));
  const p = dir > 0 ? e : 1 - e;
  const lift = Math.sin(Math.PI * p) * Math.min(H * 0.3, W * 0.4);
  const cx = W - (2 * W + 6) * p - 2, cy = H - lift - 1.5;
  // normal pointing to the folded (corner) side; its x part is always > 0, so the angle never wraps
  const a = (Math.atan2(H - cy, W - cx) * 180) / Math.PI;
  return { mx: (W + cx) / 2, my: (H + cy) / 2, a, s: Math.sin(Math.PI * p), p };
}
/** The part of the W×H sheet on one side of the fold as a clip-path polygon (flat side, or the uncovered side), shifted by dx/dy. */
function foldPolygon(W: number, H: number, f: Frame, flat = true, dx = 0, dy = 0) {
  const r = (f.a * Math.PI) / 180, nx = Math.cos(r), ny = Math.sin(r);
  const side = (x: number, y: number) => ((x - f.mx) * nx + (y - f.my) * ny) * (flat ? 1 : -1); // > 0 = the other side
  const pts: [number, number][] = [[0, 0], [W, 0], [W, H], [0, H]];
  const out: [number, number][] = [];
  for (let i = 0; i < 4; i++) {
    const A = pts[i], Bp = pts[(i + 1) % 4];
    const da = side(A[0], A[1]), db = side(Bp[0], Bp[1]);
    if (da <= 0) out.push(A);
    if ((da <= 0) !== (db <= 0)) { const k = da / (da - db); out.push([A[0] + (Bp[0] - A[0]) * k, A[1] + (Bp[1] - A[1]) * k]); }
  }
  if (out.length < 3) return 'polygon(0 0, 0 0, 0 0)';
  return `polygon(${out.map(([x, y]) => `${(x + dx).toFixed(2)}px ${(y + dy).toFixed(2)}px`).join(', ')})`;
}

/**
 * Builds the sheet in `frame` (W×H, page coordinates); it is driven frame by frame (fold() below).
 * `leaf` is the sheet that moves; whatever is under `frame` shows where the sheet has gone.
 * The printed sheet NEVER moves: its flat part is only cut along the fold (clip-path), so text and pictures stay
 * pixel-still (a rotating clip box would resample them every frame = shimmer). Only plain paper and shadows rotate.
 */
type Under = { el: HTMLElement; dx: number; dy: number };
function buildFold(frame: HTMLElement, leaf: HTMLElement, paper: HTMLCanvasElement | null, W: number, H: number, dir: 1 | -1, dur: number, under: Under | null): Fold {
  const B = Math.ceil(Math.hypot(W, H) + 60); // half-plane boxes only need to reach every point of the sheet
  const box = (cls: string, parent: Element = frame) => el(cls, parent, `width:${B}px;height:${2 * B}px`);
  // cast shadow on the page underneath, right of the fold, clipped to the page
  const clip = el('pf-castclip', frame, `width:${W}px;height:${H}px`);
  const cast = box('pf-cast', clip);
  // flat part of the sheet: a still copy cut along the fold + the curvature shade near the crease
  const keep = el('pf-sheet pf-flat', frame, `width:${W}px;height:${H}px`);
  const face = copyOf(paper); if (face) keep.appendChild(face);
  keep.appendChild(leaf);
  const curve = el('pf-curve', keep, `height:${2 * B}px`);
  // folded part, mirrored: the back of the sheet (a light frosted glass leaf) + crease highlight
  const flap = box('pf-flap'), flapIn = el('pf-sheet pf-back', flap, `width:${W}px;height:${H}px`);
  el('pf-backpaper', flapIn);
  const back = copyOf(paper); if (back) { back.className = 'pf-paper pf-through'; flapIn.appendChild(back); }
  const crease = el('pf-crease', flapIn, `height:${2 * B}px`);

  const f2 = (n: number) => n.toFixed(2);
  const line = (f: Frame, x: number) => `translate(${f2(f.mx)}px,${f2(f.my)}px) rotate(${f.a.toFixed(3)}deg) translate(${x}px,${-B}px)`;
  const apply = (f: Frame, showUnder = true) => {
    keep.style.clipPath = foldPolygon(W, H, f);
    // the page underneath shows only where the sheet has uncovered it: the two pages never overlap
    if (under && showUnder) { under.el.style.opacity = ''; under.el.style.clipPath = foldPolygon(W, H, f, false, under.dx, under.dy); }
    curve.style.transform = line(f, -64);
    const sh = Math.min(1, f.s * 2.4).toFixed(3);
    curve.style.opacity = sh;
    flap.style.transform = `translate(${f2(f.mx)}px,${f2(f.my)}px) rotate(${f.a.toFixed(3)}deg) translate(${-B}px,${-B}px)`;
    flapIn.style.transform = `translate(${B}px,${B}px) scale(-1,1) rotate(${(-f.a).toFixed(3)}deg) translate(${f2(-f.mx)}px,${f2(-f.my)}px)`;
    // the leaf fades out as it reaches the spine (it never leaves the page)
    flap.style.opacity = (f.p < 0.72 ? 1 : Math.max(0, 1 - (f.p - 0.72) / 0.24)).toFixed(3);
    crease.style.transform = line(f, 0);
    cast.style.transform = line(f, 0);
    cast.style.opacity = sh;
  };
  let raf = 0;
  return {
    // p = fold amount to show while the GPU draws the layers (0 = flat sheet)
    warm: (p) => apply(frameAt(W, H, 1, p), false),
    play: (onDone, g) => {
      if (g) {
        let v = 0, last = performance.now();
        const show = () => { const p = dir > 0 ? v : 1 - v, lift = Math.sin(Math.PI * p) * Math.min(H * 0.3, W * 0.4), cx = W - (2 * W + 6) * p - 2, cy = H - lift - 1.5; apply({ mx: (W + cx) / 2, my: (H + cy) / 2, a: (Math.atan2(H - cy, W - cx) * 180) / Math.PI, s: Math.sin(Math.PI * p), p }); };
        const led = (at: number) => {
          const dt = Math.min(50, at - last), to = g.on ? g.p : g.go ? 1 : 0, gap = to - v; last = at;
          if (g.on) v += gap * (1 - Math.exp(-dt / 38));
          else { const step = Math.max(dt / 620, Math.abs(gap) * (1 - Math.exp(-dt / 130))); v = Math.abs(gap) <= step ? to : v + Math.sign(gap) * step; }
          show(); if (!g.on && v === to) { raf = 0; onDone(); return; }
          raf = requestAnimationFrame(led);
        };
        show(); raf = requestAnimationFrame(led); return;
      }
      // its clock starts with the first picture that comes on time: while the browser is still laying out the new layers, not a moment of the movement is lost
      let t0 = 0, son = performance.now(); const kur = son;
      const tick = (now: number) => {
        if (!t0) { const ara = now - son; son = now; if ((ara < 5 || ara > 40) && now - kur < 260) { raf = requestAnimationFrame(tick); return; } t0 = now - Math.min(17, ara); }
        const t = (now - t0) / dur;
        apply(frameAt(W, H, dir, t));
        if (t >= 1) { raf = 0; onDone(); return; }
        raf = requestAnimationFrame(tick);
      };
      apply(frameAt(W, H, dir, 0));
      raf = requestAnimationFrame(tick);
    },
    stop: () => { if (raf) cancelAnimationFrame(raf); raf = 0; },
  };
}

/** Copies keep the scroll position of the page they were taken from (set once attached, so nothing jumps). */
function restoreScroll(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-scroll]').forEach((c) => {
    const sc = c.querySelector<HTMLElement>('.cb-clone-scroll');
    if (sc) sc.scrollTop = Number(c.dataset.scroll) || 0;
  });
}

/** Called once the new page is in the DOM (useLayoutEffect): plays the turn. */
export function playPageTurn() {
  const snap = pending, held = grip; grip = null;
  pending = null;
  const page = document.querySelector<HTMLElement>('.cb-right .cb-scroll');
  if (!snap?.region && page) page.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  if (!snap) return;
  const host = document.querySelector<HTMLElement>('.cb-right');
  const stage = document.querySelector('.cb-stage');
  if (!host || !stage) return;
  const mobile = eni() < 761;
  const dur = (snap.region ? (mobile ? 820 : 900) : mobile ? 950 : 1150) * (import.meta.env.DEV ? Number((window as unknown as { __slow?: number }).__slow) || 1 : 1);

  // where the sheet lives
  let pr: Rect, rootRect: Rect, radius = '0px';
  if (snap.region) {
    const sc = page?.getBoundingClientRect();
    const r = snap.region.rect;
    const top = Math.max(r.top, sc?.top ?? 0), bottom = Math.min(r.top + r.height, sc?.bottom ?? boyu());
    if (bottom - top < 40) return;
    pr = { left: r.left, top, width: r.width, height: bottom - top };
    rootRect = pr;
    radius = '18px';
  } else {
    const r = host.getBoundingClientRect();
    pr = { left: r.left, top: r.top, width: r.width, height: r.height };
    // the sheet stays on its own page: it never swings over the spine onto the side menu
    rootRect = pr;
    radius = getComputedStyle(host).borderRadius || '20px';
  }
  const root = el('pf-root', stage, `left:${rootRect.left}px;top:${rootRect.top}px;width:${rootRect.width}px;height:${rootRect.height}px`);
  root.setAttribute('aria-hidden', 'true');
  const frame = el('pf-frame', root, `left:${pr.left - rootRect.left}px;top:${pr.top - rootRect.top}px;width:${pr.width}px;height:${pr.height}px;--pf-r:${radius}`);
  const W = pr.width, H = pr.height;
  // the live new page is hidden until the sheet uncovers it (no new page shining through the old one)
  const liveEl = snap.region ? document.querySelector<HTMLElement>(`.cb-right .turn-region[data-turn-scope="${CSS.escape(snap.region.scope)}"]`) : host;
  // opacity, not visibility: the painter still sees its boxes
  if (liveEl) liveEl.style.opacity = '0';
  freeze(true);

  const z = zoomOf(liveEl ?? host) || 1;

  /** A sheet-sized copy, positioned like the live content. */
  const sheet = (tpl: HTMLElement, scrollTop: number, srcRect?: Rect) => {
    const c = tpl; // the copy itself: copying it once more doubled the work of every turn
    if (snap.region) {
      const at = srcRect ?? snap.region.rect;
      c.style.position = 'absolute';
      c.style.zoom = String(z);
      c.style.left = `${(at.left - pr.left) / z}px`;
      c.style.top = `${(at.top - pr.top) / z}px`;
      c.style.width = `${at.width / z}px`;
      // same ancestors as the live page, so the copy keeps exactly the same look
      const ctx = document.createElement('div');
      ctx.className = 'main pf-ctx';
      ctx.appendChild(c);
      const page = document.createElement('div');
      page.className = 'cb-right pf-wrap';
      page.appendChild(ctx);
      return page;
    } else {
      c.dataset.scroll = String(scrollTop);
      c.style.setProperty('zoom', String(z), 'important');
      c.style.setProperty('width', `${W / z}px`, 'important');
      c.style.setProperty('height', `${H / z}px`, 'important');
    }
    return c;
  };

  // until the new page is ready the old one stays put (no empty "Opening…" frame)
  const hold = el(`pf-hold${snap.region ? ' region' : ''}`, frame);
  { const p = copyOf(snap.paper); if (p) hold.appendChild(p); }
  hold.appendChild(sheet(snap.tpl, snap.scrollTop));
  restoreScroll(hold);
  let timer = 0, fold: Fold | null = null, done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(timer); fold?.stop(); root.remove(); if (liveEl) { liveEl.style.opacity = ''; liveEl.style.clipPath = ''; } freeze(false); if (running === finish) running = null; hot(200); };
  running = finish; if (held) held.live = true;
  const t0 = performance.now();
  const start = () => {
    if (done) return;
    if (host.querySelector('.cr-loading') && performance.now() - t0 < 1200) { timer = window.setTimeout(start, 40); return; }
    hazirla(host, katla); // the new page is painted strip by strip under the old one
  };
  const katla = () => {
    if (done) return; const forward = snap.dir > 0;
    let leaf: HTMLElement;
    if (forward) {
      // forward: the sheet is the old page; the live new page is underneath
      leaf = hold.lastElementChild as HTMLElement; // the very copy that lay there; made only once
      hold.remove();
    } else {
      // back: the sheet is the new page coming back; the old page stays underneath until it is covered
      const nreg = snap.region ? document.querySelector<HTMLElement>(`.cb-right .turn-region[data-turn-scope="${CSS.escape(snap.region.scope)}"]`) : null;
      leaf = snap.region ? (nreg ? sheet(cloneRegion(nreg), 0, rectOf(nreg)) : sheet(snap.tpl.cloneNode(true) as HTMLElement, 0)) : sheet(cloneHost(host), 0);
    }
    // forward: the live new page is uncovered; back: the old page (still copy) is uncovered while the live page waits hidden
    let under: Under | null = null;
    if (forward && liveEl) { const lr = liveEl.getBoundingClientRect(); under = { el: liveEl, dx: pr.left - lr.left, dy: pr.top - lr.top }; }
    else if (!forward) under = { el: hold, dx: 0, dy: 0 };
    fold = buildFold(frame, leaf, snap.region ? paperOf(pr) : forward ? snap.paper : paperOf(rootRect), W, H, snap.dir, dur, under);
    restoreScroll(frame);
    // warm-up: the flat sheet is drawn for two frames before anything moves (invisible when turning back) → no white tiles
    const keep = frame.querySelector<HTMLElement>('.pf-flat');
    fold.warm(0);
    if (keep && !forward) keep.style.opacity = '0.004';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (done || !fold) return;
      if (keep) keep.style.opacity = '';
      drawNow(); // words may have been translated since
      if (held) { fold.play(() => (held.go ? finish() : undoTurn(snap.from ?? lastPath, snap.scrollTop, finish)), held); return; }
      pageSound(dur / 1000);
      fold.play(finish);
    }));
  };
  timer = window.setTimeout(start, 30);
}
