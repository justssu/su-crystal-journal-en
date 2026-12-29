// A little window that opens beside a button or a word. It hangs in the body, so no box of the page cuts it or lends it its handwriting;
// it always lies inside the part of the screen that can be seen (above the phone's keyboard too) and never covers what opened it.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { altKenar, eni } from '../lib/ekran';

type Yer = HTMLElement | null | (() => DOMRect | null);
/** the place of the button; its height is that of the whole tool head it stands in, so that the window touches none of the other tools */
const oku = (y: Yer) => {
  if (typeof y === 'function') return y(); if (!y?.isConnected) return null;
  const r = y.getBoundingClientRect(), s = (y.closest('.alet') ?? y.closest('.eb'))?.getBoundingClientRect(); return s ? new DOMRect(r.left, Math.min(r.top, s.top), r.width, Math.max(r.bottom, s.bottom) - Math.min(r.top, s.top)) : r;
};
let kapandi = 0;
/** a touch that has just closed a little window does nothing else */
export const kapandiSay = () => { kapandi = performance.now(); };
export const yeniKapandi = () => performance.now() - kapandi < 450;
/** keeps the caret where it is while a button is pressed */
export const birakma = (e: { preventDefault: () => void }) => e.preventDefault();

export function Acilir({ yer, onClose, children, en = 300, label, ust, rihtim, className = '' }: {
  yer: Yer; onClose?: () => void; children: ReactNode; /** width */ en?: number; label: string; /** above the place, if there is room */ ust?: boolean; /** lies at the foot of what can be seen, right above the keyboard, and not beside the place */ rihtim?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null), kapat = useRef(onClose), yerR = useRef(yer); kapat.current = onClose; yerR.current = yer;
  const koy = useRef(() => {}); koy.current = () => {
    const el = ref.current, r = oku(yer); if (!el || !r) return;
    const v = window.visualViewport, yakin = (v?.scale ?? 1) > 1.01, L = 0, W = eni(), T = yakin ? 0 : v?.offsetTop ?? 0, H = altKenar() - T, P = 8;
    el.style.width = `${Math.min(en, W - 2 * P)}px`; el.style.maxHeight = 'none'; const h = el.offsetHeight, w = el.offsetWidth;
    if (rihtim) { el.style.maxHeight = `${H - 2 * P}px`; el.style.left = `${(W - w) / 2}px`; el.style.top = `${Math.max(T + P, T + H - P - h)}px`; return; }
    const alt = T + H - r.bottom - 2 * P, uste = r.top - T - 2 * P, yukari = ust ? uste >= Math.min(h, 60) : h > alt && uste > alt, yerVar = yukari ? uste : alt;
    const m = Math.min(h, Math.max(150, yerVar)); el.style.maxHeight = `${Math.min(m, H - 2 * P)}px`;
    el.style.left = `${Math.max(L + P, Math.min(r.left, L + W - w - P))}px`;
    el.style.top = `${Math.max(T + P, Math.min(yukari ? r.top - P - m : r.bottom + P, T + H - P - m))}px`;
  };
  useLayoutEffect(() => koy.current());
  useEffect(() => {
    const yeni = () => koy.current(), v = window.visualViewport;
    const dis = (e: Event) => { const t = e.target as Node; if (!kapat.current || ref.current?.contains(t) || (typeof yerR.current !== 'function' && yerR.current?.contains(t))) return; kapandi = performance.now(); kapat.current(); };
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape' && kapat.current) { e.stopPropagation(); e.preventDefault(); kapat.current(); } };
    addEventListener('resize', yeni); addEventListener('klavye', yeni); document.addEventListener('scroll', yeni, true); v?.addEventListener('resize', yeni); v?.addEventListener('scroll', yeni);
    document.addEventListener('pointerdown', dis, true); addEventListener('keydown', tus, true);
    return () => { removeEventListener('resize', yeni); removeEventListener('klavye', yeni); document.removeEventListener('scroll', yeni, true); v?.removeEventListener('resize', yeni); v?.removeEventListener('scroll', yeni); document.removeEventListener('pointerdown', dis, true); removeEventListener('keydown', tus, true); };
  }, []);
  return createPortal(<div ref={ref} className={`acilir ${className}`} role="dialog" aria-label={label} onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('input, select')) e.preventDefault(); }}>{children}</div>, document.body);
}
