// Gerçekçi sayfa çevirme: ciltten (sol kenar) dönen, kıvrılan kâğıt yaprak.
// İleri: eski sayfa sağ kenarından kalkıp sola döner, altında yeni sayfa açılır. Geri: sayfa soldan gelip sağa kapanır.
// Yaprak dikey dilimlerden oluşur (serbest kenar önde gider → kâğıt kıvrılır). Yalnız transform/opacity + Web Animations:
// yeni sayfa çizilirken bile animasyon takılmaz. Hareketi azalt / sade modda kapalı.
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

// ── kıvrılan yaprak ──
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
const el = (cls: string, parent: Element, css = '') => { const d = document.createElement('div'); d.className = cls; if (css) d.style.cssText = css; parent.appendChild(d); return d; };
function withScroll(c: HTMLElement, top: number) { const s = c.querySelector<HTMLElement>('.cb-clone-scroll'); if (s) s.scrollTop = top; }

const STEPS = 48, LAG = 0.22;

/** Yaprağı kurar ve oynatır. dir 1: 0° → -180° (sola). dir -1: -180° → 0° (sağa). */
function turnLeaf(root: HTMLElement, page: HTMLElement, scrollTop: number, dir: 1 | -1, W: number, radius: string, dur: number): Animation[] {
  const N = innerWidth < 761 ? 6 : 9;
  const sw = W / N;
  const cast = el('pf-cast', el('pf-clip', root, `border-radius:${radius}`));
  const leaf = el('pf-leaf', root);
  // dilim açıları: serbest kenar önde gider, cilt tarafı arkadan gelir
  const angles: number[][] = Array.from({ length: N }, () => []);
  for (let k = 0; k <= STEPS; k++) {
    const t = k / STEPS;
    for (let i = 0; i < N; i++) {
      const q = ease(clamp((t - LAG * (1 - i / (N - 1))) / (1 - LAG)));
      angles[i].push(-180 * (dir > 0 ? q : 1 - q));
    }
  }
  // ilk ve son %14'te yaprak menü sayfasının üstünde belirir / söner
  const fade = (t: number) => (dir > 0 ? clamp((1 - t) / 0.14) : clamp(t / 0.14));
  const timing: KeyframeAnimationOptions = { duration: dur, easing: 'linear', fill: 'both' };
  const anims: Animation[] = [];
  let parent: HTMLElement = leaf;
  const copies: HTMLElement[] = [];
  for (let i = 0; i < N; i++) {
    const seg = el('pf-seg', parent, `left:${i ? sw : 0}px;width:${sw}px`);
    const last = i === N - 1;
    const round = last ? `border-radius:0 ${radius} ${radius} 0;` : '';
    const front = el('pf-face pf-front', seg, `${round}width:${sw + (last ? 0 : 1)}px`);
    const copy = (i ? page.cloneNode(true) : page) as HTMLElement;
    copy.style.cssText = `position:absolute;top:0;left:${-i * sw}px;width:${W}px;height:100%;right:auto;bottom:auto`;
    front.appendChild(copy); copies.push(copy);
    const fsh = [el('pf-sh pf-a', front), el('pf-sh pf-b', front)];
    const back = el('pf-face pf-back', seg, `${round}width:${sw + (last ? 0 : 1)}px`);
    const bsh = [el('pf-sh pf-b', back), el('pf-sh pf-a', back)]; // arka yüz aynalı: sol sınır sağda
    anims.push(seg.animate(angles[i].map((a, k) => ({ transform: `rotateY(${(a - (i ? angles[i - 1][k] : 0)).toFixed(3)}deg)` })), timing));
    // gölge dilim sınırlarında komşuyla aynı değerde: dilim çizgisi görünmez, kâğıt tek parça kıvrılır
    const lift = (j: number, k: number) => Math.sin((Math.abs(angles[j][k]) * Math.PI) / 180);
    [[Math.max(0, i - 1), i / N], [Math.min(N - 1, i + 1), (i + 1) / N]].forEach(([j, x], side) => {
      const v = (k: number) => (lift(i, k) + lift(j, k)) / 2;
      anims.push(fsh[side].animate(angles[i].map((_, k) => ({ opacity: (v(k) * (0.46 - 0.2 * x)).toFixed(3) })), timing));
      anims.push(bsh[side].animate(angles[i].map((_, k) => ({ opacity: (v(k) * (0.5 - 0.3 * x)).toFixed(3) })), timing));
    });
    for (const f of [front, back]) anims.push(f.animate(angles[i].map((_, k) => ({ opacity: fade(k / STEPS).toFixed(3) })), timing));
    parent = seg;
  }
  for (const c of copies) withScroll(c, scrollTop);
  // alttaki sayfaya düşen gölge, yaprağın serbest kenarının izdüşümünü izler
  anims.push(cast.animate(angles[0].map((_, k) => {
    let x = 0; for (let i = 0; i < N; i++) x += sw * Math.cos((angles[i][k] * Math.PI) / 180);
    const m = Math.abs(angles[N >> 1][k]);
    return { transform: `translateX(${Math.max(0, x).toFixed(1)}px)`, opacity: Math.sin((m * Math.PI) / 180).toFixed(3) };
  }), timing));
  return anims;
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
  const radius = getComputedStyle(host).borderTopRightRadius || '20px';
  const dur = innerWidth < 761 ? 820 : 1050;
  const root = el('pf-root', stage, `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`);
  root.setAttribute('aria-hidden', 'true');
  // yeni sayfa hazır olana kadar eski sayfa yerinde durur (boş / "Opening…" karesi görünmez)
  const hold = el('pf-hold', root, `border-radius:${radius}`);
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
    anims = turnLeaf(root, leafPage, forward ? snap.scrollTop : 0, snap.dir, rect.width, radius, dur);
    anims[0].onfinish = () => {
      if (forward) return finish();
      // geri: kapanan yaprak canlı sayfaya yumuşakça karışır
      hold.remove();
      const f = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      f.onfinish = finish; anims.push(f);
    };
  };
  timer = window.setTimeout(start, 30);
}
