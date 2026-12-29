// Fareyle sayfa geçişi: sağ/sol alt köşeyi tut-sürükle ya da tıkla (sonraki/önceki bölüm, defter sırası),
// izleme panelinde iki parmakla yatay kaydırma, farenin geri/ileri yan tuşları (tarayıcı geçmişi).
import { eni } from '../lib/ekran';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { isActive, turnOrder } from './Nav';
import { canTurn, gripTurn } from '../su19/turn';

/** a finger that starts on something which itself moves sideways (or on the drawing paper) belongs to that thing; everywhere else, the rings and the margins too, it turns the page */
const busyHere = (t: EventTarget | null) => {
  const el = t as HTMLElement | null; if (!el?.closest || !el.closest('#root') || document.querySelector('.cr-scrim, .scrim, .lb, .dialog, .cmdk, .bell-panel, .dinler') || document.documentElement.matches('.klavye, .editing, .yalniz')) return true;
  return !!el.closest('.ink-yuz:not([hidden]), .ink-it, .ink-sec, .tut, .boy, .kag.tasi :is(.block-row, .srb), .acilir, input[type="range"], .zs, .tg, [draggable="true"], .cr-dock, .mik-b, .cb-corner');
};
/** a strip that can still slide in the finger's direction slides; at its end the page turns */
const slides = (t: EventTarget | null, d: 1 | -1) => {
  for (let n = t as HTMLElement | null; n && !n.matches('.cb-scroll, .main'); n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4) { const ox = getComputedStyle(n).overflowX; if ((ox === 'auto' || ox === 'scroll') && (d > 0 ? n.scrollLeft < n.scrollWidth - n.clientWidth - 3 : n.scrollLeft > 3)) return true; }
  return false;
};
const blocked = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el?.closest) return true;
  if (document.querySelector('.cr-scrim, .lb, .dialog, .cmdk')) return true;
  if (el.closest('input, textarea, select, [contenteditable="true"], .zs, .tg')) return true;
  // yatay kayan bir öğenin içindeyse (sekmeler, galeri şeridi) ona bırak
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) { const ox = getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'scroll') return true; }
  }
  return false;
};

export function PageCorners() {
  const loc = useLocation();
  const nav = useNavigate();
  const order = turnOrder(), idx = order.findIndex((n) => isActive(loc.pathname, n));
  const prev = idx > 0 ? order[idx - 1] : null;
  const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
  const go = useRef<(d: 1 | -1) => void>(() => {});
  go.current = (d) => { const t = d > 0 ? next : prev; if (t) nav(t.to); };

  // on the phone the notebook goes round: before the first page comes the last one
  const swipe = useRef<(d: 1 | -1) => (() => void) | null>(() => null);
  swipe.current = (d) => { const t = order[((idx < 0 ? 0 : idx + d) + order.length) % order.length]; return t && t !== order[idx] ? () => nav(t.to) : null; };

  useEffect(() => {
    let acc = 0, last = 0, until = 0;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || (window.visualViewport?.scale ?? 1) > 1.02 || document.documentElement.classList.contains('editing') || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.6) return;
      const now = performance.now();
      if (now < until || blocked(e.target)) return;
      if (now - last > 220) acc = 0;
      last = now; acc += e.deltaX;
      if (Math.abs(acc) > 150) { until = now + 1000; const d = acc > 0 ? 1 : -1; acc = 0; go.current(d); }
    };
    // phone & tablet: the sheet follows one finger sideways, both ways; let go early and it falls back
    let sx = 0, sy = 0, vx = 0, px = 0, pt = 0, at: HTMLElement | null = null, led: ReturnType<typeof gripTurn> | null = null, d: 1 | -1 = 1;
    const quit = () => { at?.removeEventListener('touchmove', tm); at?.removeEventListener('touchend', te); at?.removeEventListener('touchcancel', tc); at = null; led = null; };
    // the touched thing leaves with its page: the finger is followed on it, not on the window
    const ts = (e: TouchEvent) => { if (at) { led?.drop(false); quit(); } if (e.touches.length !== 1 || performance.now() < until || (window.visualViewport?.scale ?? 1) > 1.02 || busyHere(e.target)) return; const p = e.touches[0]; sx = px = p.clientX; sy = p.clientY; vx = 0; pt = e.timeStamp; at = e.target as HTMLElement; at.addEventListener('touchmove', tm, { passive: true }); at.addEventListener('touchend', te, { passive: true }); at.addEventListener('touchcancel', tc, { passive: true }); };
    const tm = (e: TouchEvent) => {
      const p = e.touches[0], dx = p.clientX - sx, dy = p.clientY - sy; if (e.touches.length > 1 && !led) return quit();
      if (e.timeStamp > pt) { vx = vx * 0.4 + ((p.clientX - px) / (e.timeStamp - pt)) * 0.6; px = p.clientX; pt = e.timeStamp; }
      if (!led) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return quit();
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        d = dx < 0 ? 1 : -1; if (slides(at, d) || !swipe.current(d)) return quit();
        if (!canTurn()) { until = performance.now() + 500; const f = swipe.current(d)!; quit(); f(); return; }
        led = gripTurn(d, swipe.current(d)!);
      }
      led.move((-dx * d - 10) / (eni() * 0.82));
    };
    const te = (e: TouchEvent) => { if (led) { const k = -(e.changedTouches[0].clientX - sx) * d, v = e.timeStamp - pt > 90 ? 0 : -vx * d; until = performance.now() + 380; led.drop(v > 0.25 || (k > eni() * 0.3 && v > -0.25)); } quit(); };
    const tc = () => { led?.drop(false); quit(); };
    addEventListener('touchstart', ts, { passive: true });
    // farenin yan tuşları: 3 = geri, 4 = ileri (Safari dahil her tarayıcıda; çift gitmesin diye varsayılan engellenir)
    const side = (e: MouseEvent) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); if (e.type === 'mouseup') e.button === 3 ? history.back() : history.forward(); } };
    addEventListener('wheel', wheel, { passive: true });
    addEventListener('mousedown', side); addEventListener('mouseup', side);
    return () => { removeEventListener('touchstart', ts); quit(); removeEventListener('wheel', wheel); removeEventListener('mousedown', side); removeEventListener('mouseup', side); };
  }, []);

  return <>
    {prev && <Corner dir={-1} label={prev.label} onGo={() => go.current(-1)} />}
    {next && <Corner dir={1} label={next.label} onGo={() => go.current(1)} />}
  </>;
}

function Corner({ dir, label, onGo }: { dir: 1 | -1; label: string; onGo: () => void }) {
  const st = useRef<{ x: number; y: number; moved: number } | null>(null);
  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* yok */ }
    st.current = { x: e.clientX, y: e.clientY, moved: 0 };
    e.currentTarget.classList.add('drag');
  };
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = st.current; if (!s) return;
    const pull = Math.max(0, (s.x - e.clientX) * dir) + Math.max(0, s.y - e.clientY) * 0.5;
    s.moved = Math.max(s.moved, Math.abs(e.clientX - s.x) + Math.abs(e.clientY - s.y));
    e.currentTarget.style.setProperty('--peel', `${Math.min(220, 40 + pull)}px`);
  };
  const up = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = st.current; st.current = null;
    const b = e.currentTarget; b.classList.remove('drag'); b.style.removeProperty('--peel');
    if (!s) return;
    const pull = (s.x - e.clientX) * dir;
    if (s.moved < 6 || pull > 60) onGo();
  };
  return (
    <button type="button" className={`cb-corner ${dir > 0 ? 'next' : 'prev'}`} aria-label={`${dir > 0 ? 'Next' : 'Previous'}page: ${label}`} title={label}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <span className="tip">{dir < 0 && <ChevronLeft size={12} />}{label}{dir > 0 && <ChevronRight size={12} />}</span>
    </button>
  );
}
