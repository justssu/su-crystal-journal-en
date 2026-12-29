// Night pages (focus, evening, the month's painting): the room goes dark, the menu steps back, the paint glows.
import { createElement, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CornerUpLeft } from 'lucide-react';
import { useNarrow } from '../lib/useNarrow';
import { isNative } from '../lib/platform';
import { remeasure, setDark } from './engine';
import { siyah } from './ground';
/** the clock and battery of the phone stay readable: white letters by night, dark ones by day */
const saat = (night: boolean) => { if (isNative) void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: night ? Style.Dark : Style.Light })).catch(() => undefined); };
export function useNight(full = true) {
  useLayoutEffect(() => { const c = document.documentElement.classList; c.add('gece'); if (full) c.add('yalniz'); setDark(true); saat(true); remeasure(); return () => { c.remove('yalniz'); if (!siyah()) c.remove('gece'); saat(siyah()); setDark(false); remeasure(); }; }, [full]);
}
/** plain black ground: the night look on every page */
export function karart() { document.documentElement.classList.toggle('gece', siyah()); saat(siyah()); setDark(false); remeasure(); }
/** the one way out of a night page: on the empty left page, or on top of the page on phones */
export function NightBack({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const narrow = useNarrow(), b = createElement('button', { type: 'button', className: 'btn btn-glass gece-don', onClick }, createElement(CornerUpLeft, { size: 15 }), children), to = document.querySelector('.cb-left');
  return narrow || !to ? b : createPortal(b, to);
}
