// The curtain of the start (its picture and words stand in index.html, so it is there before any of the app). It shows the notebook as it was painted last and
// goes only when the real one lies on the screen with its glass: the bare black page behind it is never seen.
const el = document.getElementById('perde'); let kalkti = !el, ac = () => undefined as void;
/** the notebook can be seen: whatever else wants the graphics card may begin now */
export const acildi = new Promise<void>((r) => { ac = r; if (kalkti) r(); });
export const perdeVar = () => !kalkti;
/** `kal` = this browser cannot paint: the curtain stays behind the page as its ground */
export function perdeKaldir(kal = false) {
  if (kalkti) return; kalkti = true; ac(); performance.mark('su-acildi'); if (kal) { el!.classList.add('arka'); return; }
  // first the ball and its words, then the ground: two layers of words are never seen mixed
  el!.querySelector('.pk')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' });
  const a = el!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 110, easing: 'ease-out', fill: 'forwards' }); a.onfinish = () => el!.remove(); setTimeout(() => el!.remove(), 1500);
}
if (el) setTimeout(() => perdeKaldir(), 60000);

const olcu = () => `${document.documentElement.clientWidth}x${document.documentElement.clientHeight}`; let son = '', bekleyen = 0;
/** the notebook without its words, kept for the next start. Only the painted ground: nothing of what is written in it */
async function sakla(al: () => HTMLCanvasElement | null) {
  const c = al(), st = getComputedStyle(document.documentElement), renk = [1, 2, 3, 4, 5, 6].map((i) => st.getPropertyValue(`--p${i}`).trim()), ad = olcu() + renk.join(); if (!c?.width || document.hidden || ad === son) return;
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86)); if (!b || b.size > 900_000) return;
  const src = await new Promise<string>((r) => { const o = new FileReader(); o.onload = () => r(String(o.result)); o.readAsDataURL(b); }), k = document.querySelector('.cb-right')?.getBoundingClientRect();
  try { localStorage.setItem('su:perde', JSON.stringify({ olcu: olcu(), renk, src, x: k ? k.left + k.width / 2 : 0, y: k ? k.top + k.height / 2 : 0 })); son = ad; } catch { /* no room: the next start shows the colours alone */ }
}
/** once the page rests, and again when the palette or the size has changed */
export function perdeSakla(al: () => HTMLCanvasElement | null) {
  if (!el) return; const git = () => { const f = () => void sakla(al); if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 4000 }); else f(); };
  void acildi.then(() => { setTimeout(git, 5000); setInterval(git, 120000); }); addEventListener('resize', () => { clearTimeout(bekleyen); bekleyen = window.setTimeout(git, 4000); });
}
