// Sayfa çevirme: kâğıdın kıvrılan kenarı sayfa boyunca yürür (e-kitaplardaki gibi, düz ve net).
// İleri: kıvrım sağdan sola gider, altından yeni sayfa açılır. Geri: kıvrım soldan sağa gelir, önceki sayfa serilir.
// Tek kopya + yalnız transform/opacity (Web Animations): 3B dönüşüm, maske, clip-path yok → Safari'de titremez.
import { crystal } from './scene';
import { pageFlip } from './sound';
import { NAV, isActive } from './Nav';

const off = () => {
  const c = document.documentElement.classList;
  return c.contains('simple') || matchMedia('(prefers-reduced-motion: reduce)').matches;
};
type Snap = { tpl: HTMLElement; scrollTop: number; dir: 1 | -1 };
let pending: Snap | null = null;
let running: (() => void) | null = null;
let lastPath = location.pathname;
let lastIdx = (history.state as { idx?: number } | null)?.idx ?? 0;
const navOf = (path: string) => NAV.findIndex((n) => isActive(path, n));
/** Journal mantığı: menüde ileride olan bölüme geçiş sayfayı ileri çevirir, geride olana geçiş geri çevirir; aynı bölümde derine inmek ileri. */
function dirBetween(from: string, to: string, fallback: 1 | -1): 1 | -1 {
  const a = navOf(from), b = navOf(to);
  if (a >= 0 && b >= 0 && a !== b) return b > a ? 1 : -1;
  return fallback;
}

/** Sağ sayfanın (başlık + içerik) etkileşimsiz kopyası; ekran dışındaki ağır içerik boşaltılır. */
function cloneHost(host: HTMLElement) {
  const c = host.cloneNode(true) as HTMLElement;
  // form değerleri ve kaydırma dışı öğeler: kopyalamadan sonra, aynı sırayla eşlenir
  const src = host.querySelectorAll<HTMLInputElement>('input, textarea, select');
  c.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((n, i) => { if (src[i] && src[i].type !== 'file') { n.value = src[i].value; if (n.tagName === 'TEXTAREA') n.textContent = src[i].value; else n.setAttribute('value', src[i].value); } });
  const view = host.getBoundingClientRect(), sel = '.main img, .main .plan-row, .main .task-row, .main .card, .main .block-row';
  const real = host.querySelectorAll<HTMLElement>(sel);
  c.querySelectorAll<HTMLElement>(sel).forEach((n, i) => {
    const r = real[i]?.getBoundingClientRect();
    if (r && r.height > 0 && (r.top > view.bottom + 40 || r.bottom < view.top - 40)) { n.style.width = `${r.width}px`; n.style.height = `${r.height}px`; n.style.visibility = 'hidden'; n.innerHTML = ''; n.removeAttribute('src'); }
  });
  c.removeAttribute('data-glass'); c.removeAttribute('style');
  c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  c.querySelectorAll('.cr-hero[data-glass]').forEach((n) => n.classList.add('css-glass'));
  c.querySelectorAll('[data-glass]').forEach((n) => n.removeAttribute('data-glass'));
  c.querySelectorAll('[data-fx-key]').forEach((n) => n.removeAttribute('data-fx-key'));
  c.querySelectorAll('.cb-corner, .fx-ui').forEach((n) => n.remove());
  c.querySelectorAll('video, iframe, audio').forEach((n) => { const d = document.createElement('div'); d.className = n.className; n.replaceWith(d); });
  c.className = 'cb-clone';
  c.querySelector('.cb-scroll')?.classList.replace('cb-scroll', 'cb-clone-scroll');
  return c;
}

function snapshot(dir: 1 | -1) {
  if (off()) return;
  const page = document.querySelector<HTMLElement>('.cb-right .cb-scroll');
  const host = document.querySelector<HTMLElement>('.cb-right');
  if (!page || !host) return;
  const scrollTop = page.scrollTop;
  const tpl = cloneHost(host);
  running?.();
  pending = { tpl, scrollTop, dir };
}

function onPath(next: string, dir: 1 | -1) {
  const changed = next !== lastPath;
  const d = dirBetween(lastPath, next, dir);
  lastPath = next;
  if (changed) snapshot(d);
}

/** history'yi sarmala: yönlendirici pushState'i çağırmadan önce kopya alınır. Bir kez kurulur. */
export function installPageTurn() {
  const push = history.pushState.bind(history);
  history.pushState = (data: unknown, unused: string, url?: string | URL | null) => {
    if (url != null) onPath(new URL(String(url), location.href).pathname, 1);
    lastIdx = (data as { idx?: number } | null)?.idx ?? lastIdx + 1;
    push(data, unused, url);
  };
  addEventListener('popstate', () => {
    const idx = (history.state as { idx?: number } | null)?.idx ?? lastIdx - 1;
    const dir: 1 | -1 = idx > lastIdx ? 1 : -1;
    lastIdx = idx;
    // tarayıcının geri/ileri düğmesi: yön her zaman geçmişe göre (geri = soldan sağa)
    if (location.pathname !== lastPath) { lastPath = location.pathname; snapshot(dir); }
  });
}

// ── kıvrılan sayfa ──
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const el = (cls: string, parent: Element, css = '') => { const d = document.createElement('div'); d.className = cls; if (css) d.style.cssText = css; parent.appendChild(d); return d; };
function withScroll(c: HTMLElement, top: number) { const s = c.querySelector<HTMLElement>('.cb-clone-scroll'); if (s) s.scrollTop = top; }

const STEPS = 60;

/** Yaprağı kurar ve oynatır. dir 1: kıvrım W → 0 (sola). dir -1: 0 → W (sağa). */
function turnLeaf(root: HTMLElement, page: HTMLElement, scrollTop: number, dir: 1 | -1, W: number, dur: number): Animation[] {
  const clip = el('pf-clip', root), inner = el('pf-inner', clip);
  inner.appendChild(page); withScroll(page, scrollTop);
  const cast = el('pf-cast', root), lift = el('pf-lift', root), curl = el('pf-curl', root);
  const max = Math.min(W * 0.2, 230);
  curl.style.width = `${max}px`;
  const frames: { x: number; w: number; s: number }[] = [];
  for (let k = 0; k <= STEPS; k++) {
    const e = ease(k / STEPS), p = dir > 0 ? e : 1 - e;
    const s = Math.sin(Math.PI * p);
    // kıvrım sayfanın biraz dışında biter: son karede iz kalmaz
    frames.push({ x: W - (W + 2) * p, w: max * Math.pow(Math.max(0, s), 0.7), s });
  }
  const timing: KeyframeAnimationOptions = { duration: dur, easing: 'linear', fill: 'both' };
  const run = (n: HTMLElement, f: (q: (typeof frames)[number]) => Keyframe) => n.animate(frames.map(f), timing);
  const o = (v: number) => Math.min(1, v * 1.6).toFixed(3);
  return [
    run(clip, (q) => ({ transform: `translate3d(${(q.x - W).toFixed(2)}px,0,0)` })),
    run(inner, (q) => ({ transform: `translate3d(${(W - q.x).toFixed(2)}px,0,0)` })),
    run(curl, (q) => ({ transform: `translate3d(${(q.x - q.w).toFixed(2)}px,0,0) scaleX(${(q.w / max).toFixed(4)})`, opacity: o(q.s * 3) })),
    run(cast, (q) => ({ transform: `translate3d(${q.x.toFixed(2)}px,0,0)`, opacity: o(q.s) })),
    run(lift, (q) => ({ transform: `translate3d(${(q.x - q.w - 70).toFixed(2)}px,0,0)`, opacity: o(q.s) })),
  ];
}

/** New page DOM'a yerleşince (useLayoutEffect) çağrılır: animasyonu oynatır. */
export function playPageTurn() {
  const snap = pending;
  pending = null;
  const page = document.querySelector<HTMLElement>('.cb-right .cb-scroll');
  if (page) page.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  if (!snap) return;
  const host = document.querySelector<HTMLElement>('.cb-right');
  const stage = document.querySelector('.cb-stage');
  if (!host || !stage) return;
  const rect = host.getBoundingClientRect();
  const radius = getComputedStyle(host).borderRadius || '20px';
  const dur = innerWidth < 761 ? 620 : 760;
  const root = el('pf-root', stage, `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border-radius:${radius}`);
  root.setAttribute('aria-hidden', 'true');
  // yeni sayfa hazır olana kadar eski sayfa yerinde durur (boş / "Opening…" karesi görünmez)
  const hold = el('pf-hold', root);
  const old = snap.tpl.cloneNode(true) as HTMLElement;
  hold.appendChild(old); withScroll(old, snap.scrollTop);
  let timer = 0, anims: Animation[] = [], done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(timer); anims.forEach((a) => a.cancel()); root.remove(); crystal.hold(false); if (running === finish) running = null; };
  running = finish;
  crystal.hold(true);
  const t0 = performance.now();
  const start = () => {
    if (done) return;
    if (host.querySelector('.cr-loading') && performance.now() - t0 < 900) { timer = window.setTimeout(start, 40); return; }
    pageFlip(dur / 1000);
    const forward = snap.dir > 0;
    // ileri: yaprak = eski sayfa, altta canlı yeni sayfa. Geri: yaprak = yeni sayfa, altta eski sayfa.
    const leafPage = forward ? snap.tpl : cloneHost(host);
    if (forward) hold.remove();
    anims = turnLeaf(root, leafPage, forward ? snap.scrollTop : 0, snap.dir, rect.width, dur);
    anims[0].onfinish = () => {
      if (forward) return finish();
      // geri: serilen sayfa canlı sayfaya yumuşakça karışır
      hold.remove();
      const f = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
      f.onfinish = finish; anims.push(f);
    };
  };
  timer = window.setTimeout(start, 30);
}
