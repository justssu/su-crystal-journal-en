// The phone keyboard lies over the notebook; the notebook itself never moves. The page only gets room to scroll the line you write into sight.
import { klavye } from '../lib/ekran';
import { hot } from './engine';

const root = () => document.documentElement;
let tall = 0;
function show(h: number) {
  const on = h > 60; klavye.h = on ? h : 0; if (on !== root().classList.contains('klavye')) hot(500); // the bottom bar goes and comes back without its size changing: its signs are measured anew, or they stay away
  root().classList.toggle('klavye', on); root().style.setProperty('--klv', `${on ? h : 0}px`);
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  if (!on) return;
  requestAnimationFrame(() => {
    const el = document.activeElement as HTMLElement | null, sc = el?.closest<HTMLElement>('.cb-scroll, .cr-ic, .dialog, .bell-panel'); if (!el || !sc) return;
    const s = getSelection(), rg = s?.rangeCount && el.isContentEditable ? s.getRangeAt(0).getBoundingClientRect() : null, r = rg && rg.height ? rg : el.getBoundingClientRect(), floor = innerHeight - h - 74, top = sc.getBoundingClientRect().top + 60;
    if (r.bottom > floor) sc.scrollTop += r.bottom - floor; else if (r.top < top) sc.scrollTop -= top - r.top;
  });
}
export function installKeyboard() {
  addEventListener('klavye', (e) => show(Number((e as unknown as { h?: number }).h ?? 0)));
  document.addEventListener('focusin', () => { if (root().classList.contains('klavye')) show(tall); });
  addEventListener('klavye', (e) => { tall = Number((e as unknown as { h?: number }).h ?? 0); });
}
