// Icon-only buttons: their name appears the instant the mouse is over them and goes the instant it leaves.
import { eni, boyu } from '../lib/ekran';
import { useEffect } from 'react';

const SEL = 'button, a, [role="button"], [role="tab"], [role="radio"], summary, label, .fx-rs';
const WORD = /[\p{L}\p{N}]/u;
/** no visible words inside (labels hidden by CSS count as hidden) */
function iconOnly(el: Element) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!WORD.test(n.nodeValue ?? '')) continue;
    const p = n.parentElement!, cs = getComputedStyle(p);
    if (cs.visibility !== 'hidden' && parseFloat(cs.fontSize) >= 5 && p.getBoundingClientRect().width > 2) return false;
  }
  return !el.querySelector('input:not([type="checkbox"], [type="radio"], [type="file"]), select, textarea');
}

export function Tips() {
  useEffect(() => {
    const tip = document.createElement('div');
    tip.className = 'su-tip no-i18n'; tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);
    let cur: Element | null = null, kept: string | null = null;
    const hide = () => {
      if (cur && kept !== null && !cur.hasAttribute('title')) cur.setAttribute('title', kept);
      cur = null; kept = null; tip.classList.remove('on');
    };
    const show = (el: Element) => {
      const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
      const pic = el.querySelector('img, canvas, video'); // a picture is not an icon
      if (!name || !iconOnly(el) || (pic && pic.getBoundingClientRect().width > 64)) return;
      cur = el;
      kept = el.getAttribute('title');
      if (kept !== null) el.removeAttribute('title'); // no second, delayed browser tooltip
      tip.textContent = name; tip.classList.add('on');
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = `${Math.round(Math.max(6, Math.min(r.left + r.width / 2 - w / 2, eni() - w - 6)))}px`;
      tip.style.top = `${Math.round(r.bottom + 6 + h <= boyu() - 6 ? r.bottom + 6 : Math.max(6, r.top - h - 6))}px`;
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = (e.target as Element).closest?.(SEL) ?? null;
      if (el === cur) return;
      hide(); if (el) show(el);
    };
    const out = (e: PointerEvent) => { if (cur && !(e.relatedTarget && cur.contains(e.relatedTarget as Node))) hide(); };
    const focus = (e: FocusEvent) => { const el = e.target as Element; if (el.matches?.(':focus-visible') && el.matches(SEL)) { hide(); show(el); } };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('scroll', hide, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', key);
    return () => {
      hide(); tip.remove();
      document.removeEventListener('pointerover', over); document.removeEventListener('pointerout', out);
      document.removeEventListener('pointerdown', hide, true); document.removeEventListener('scroll', hide, true);
      document.removeEventListener('focusin', focus); document.removeEventListener('focusout', hide); document.removeEventListener('keydown', key);
    };
  }, []);
  return null;
}
