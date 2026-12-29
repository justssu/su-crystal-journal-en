import { useLayoutEffect } from 'react';

const ROW = 44, ARA = 10; // one row always shows; the space left over goes between the rows, at most this much each

/** the rows of a list (KayanListe.tsx), without its glass and without the hours beside the rows (they would be counted twice) */
const satirlar = (el: HTMLElement) => [...(el.querySelector(':scope > .kay') ?? el).children].filter((c) => !c.matches('.gl-wrap, .tup, .sa-t'));

/** A list inside a box of fixed height ends with a whole row, never with half of one. */
function fit(el: HTMLElement) {
  el.style.maxHeight = ''; el.style.removeProperty('--ek');
  const h = el.clientHeight, pad = parseFloat(getComputedStyle(el.querySelector(':scope > .kay') ?? el).paddingBottom) || 0;
  if (!h || el.scrollHeight <= h + 1) return;
  const top = el.getBoundingClientRect().top + el.clientTop - el.scrollTop;
  const ends = [...new Set(satirlar(el).map((c) => Math.round(c.getBoundingClientRect().bottom - top)))].sort((a, b) => a - b);
  const full = ends.filter((b) => b + pad <= h + 1), last = full.at(-1);
  if (last === undefined) { el.style.maxHeight = `${Math.max(ROW, (ends[0] ?? ROW) + pad)}px`; return; }
  const ek = full.length > 1 ? Math.min(ARA, Math.floor((h - last - pad) / (full.length - 1))) : 0;
  if (ek > 0) el.style.setProperty('--ek', `${ek}px`);
  el.style.maxHeight = `${last + pad + Math.max(0, ek) * (full.length - 1)}px`;
}

/** Keeps every list on Home on whole rows: after a change of size, of the list itself and of the fonts. */
export function useTamSatir() {
  useLayoutEffect(() => {
    const grid = document.querySelector<HTMLElement>('.ev-grid'); if (!grid) return;
    let raf = 0;
    const gorulen = new WeakSet<Element>(); let ro: ResizeObserver | null = null;
    // the rows are watched too: a note whose words come late grows without its box changing
    const all = () => grid.querySelectorAll<HTMLElement>('.scroll-y').forEach((l) => { fit(l); satirlar(l).forEach((c) => { if (ro && !gorulen.has(c)) { gorulen.add(c); ro.observe(c); } }); });
    const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(all); };
    ro = new ResizeObserver(soon); const mo = new MutationObserver((l) => { if (l.some((m) => !(m.target as Element).closest?.('.gl-wrap'))) soon(); });
    [...grid.children].forEach((c) => ro!.observe(c)); mo.observe(grid, { childList: true, subtree: true });
    all(); void document.fonts?.ready.then(soon);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); mo.disconnect(); };
  }, []);
}
