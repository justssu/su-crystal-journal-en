// The true size of the window. Safari reports only the part that can be seen as `innerWidth` / `innerHeight` once a page is drawn nearer with two fingers:
// the notebook was then painted for a much smaller window and ended in a hard cut in the middle of the page (25 Dec 2026). Always use these two.
let w = 0, h = 0, cw = 0, ch = 0;
function olc() {
  const k = document.documentElement, yakin = (window.visualViewport?.scale ?? 1) > 1.01, W = k.clientWidth, H = k.clientHeight;
  if (!w || !yakin) { w = innerWidth; h = innerHeight; if (yakin) { w = W || w; h = H || h; } } else if (W !== cw || H !== ch) { w += W - cw; h += H - ch; }
  cw = W; ch = H;
}
let taze = false;
function bak() { if (!taze) { olc(); taze = true; queueMicrotask(() => { taze = false; }); } }
export const eni = () => { bak(); return w; };
export const boyu = () => { bak(); return h; };
/** height of the phone's keyboard with the bar over it, as the app tells it (klavye.ts); on the web the browser makes `visualViewport` smaller instead */
export const klavye = { h: 0 };
/** the lowest line of the screen that can be seen: above the keyboard, wherever the page runs */
export const altKenar = () => { const v = window.visualViewport, a = boyu() - klavye.h; return !v || v.scale > 1.01 ? a : Math.min(a, v.offsetTop + v.height); };
