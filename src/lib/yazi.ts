// Small helpers for every place she writes: words that are not saved yet are never lost, and a text without a title takes its first line.
import { useCallback, useRef, useState } from 'react';

const ON = 'su:taslak:';
/** like useState(''), but the words stay when she leaves the page or closes the app before saving; an empty text forgets them (and signing out: `clearLocalData`) */
export function useTaslak(ad: string): [string, (v: string | ((o: string) => string)) => void] {
  const [v, setV] = useState(() => { try { return localStorage.getItem(ON + ad) ?? ''; } catch { return ''; } }), son = useRef(v);
  const yaz = useCallback((n: string | ((o: string) => string)) => { const y = typeof n === 'function' ? n(son.current) : n; son.current = y; setV(y); try { if (y.trim()) localStorage.setItem(ON + ad, y); else localStorage.removeItem(ON + ad); } catch { /* private window */ } }, [ad]);
  return [v, yaz];
}
/** the first line of a text as its title, cut at a word */
export function ilkSatir(t: string, en = 80) { const l = t.trim().split('\n')[0].trim(); return l.length > en ? `${l.slice(0, en - 2).replace(/\s+\S*$/, '')}…` : l; }
