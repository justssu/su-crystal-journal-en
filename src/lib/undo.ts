// Düzenleme modunda geri al / yinele: her düzen kaydından önce değişen ui_prefs anahtarları saklanır.
import { useSyncExternalStore } from 'react';

type Prefs = Record<string, unknown>;
interface Step { before: Prefs; after: Prefs; at: number }
const SKIP = new Set(['recent_items', 'recent_blocks', 'tree_open', 'editor']);
let past: Step[] = [], future: Step[] = [];
const subs = new Set<() => void>();
let state = { undo: false, redo: false };
const emit = () => { state = { undo: !!past.length, redo: !!future.length }; subs.forEach((f) => f()); };

export function recordPrefs(prev: object, next: object) {
  if (!document.documentElement.classList.contains('editing')) return;
  const a = prev as Prefs, b = next as Prefs, before: Prefs = {}, after: Prefs = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (SKIP.has(k) || a[k] === b[k] || JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
    before[k] = a[k]; after[k] = b[k];
  }
  if (!Object.keys(after).length) return;
  const now = Date.now(), top = past[past.length - 1];
  // aynı hareketin art arda kayıtları (kaydırıcı, iki parçalı kayıt) tek adım olur
  if (top && now - top.at < 350) { top.before = { ...before, ...top.before }; top.after = { ...top.after, ...after }; top.at = now; }
  else past = [...past, { before, after, at: now }].slice(-100);
  future = [];
  emit();
}
export function takeStep(dir: 'undo' | 'redo'): Prefs | null {
  const s = (dir === 'undo' ? past : future).pop();
  if (!s) return null;
  s.at = 0;
  (dir === 'undo' ? future : past).push(s);
  emit();
  return dir === 'undo' ? s.before : s.after;
}
export function clearHistory() { past = []; future = []; emit(); }
export const useHistoryState = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
