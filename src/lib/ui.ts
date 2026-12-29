import { recordPrefs } from './undo';
// Home özelleştirmesi (profiles.ui_prefs): kart başlıkları, göster/gizle, Boston saati. Cihazlar arasında eşitlenir.
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useProfile } from './data';
import { supabase } from './supabase';
import { prefsSync } from './prefsSync';
import type { Profile } from './types';

/** Favori / son açılan öğe (sayfa, proje, eser, etiket…). */
export interface NavRef { kind: 'page' | 'project' | 'artwork' | 'tag' | 'opportunity' | 'contact'; id: string; label: string; icon?: string | null; href: string }
export interface UiPrefs {
  rhythm?: { start?: string; end?: string }; areas?: string[];
  titles?: Record<string, string>; hide?: string[]; boston?: boolean; avatar?: string | null; bg?: string | null; favorites?: NavRef[]; recent_items?: NavRef[];
  layout?: Record<string, import('./layout').ScreenLayout>; home_presets?: Record<string, import('./layout').ScreenLayout>; home_active?: string;
  free_layout?: Record<string, import('./freeform').FreeMap>; // free placement per `${screen}|d` (computer) / `|t` (tablet)
  layout_mode?: Record<string, import('./freeform').LayoutMode>; // per `${screen}|d|t|p`
  free_gap?: number; // minimum space between boxes in px
  welcomed?: boolean; // first-steps card on Home dismissed
  nft_builtin?: boolean; // the app's built-in NFT collections (off for new accounts)
  pic_notes?: Record<string, string>; // her own words for one picture (file id or artwork key)
  cover_seed?: Record<string, number>; // collection projects: which random artwork is the cover / icon
  avatar_history?: string[]; // every profile photo used (storage paths), newest first
  bg_history?: string[]; // every background used (storage paths or image URLs), newest first
  todo_hidden?: string[]; // completed to-dos removed from the Home card (still in Tasks)
  dock?: string[]; nav_pins?: NavRef[]; sort?: Record<string, string>; view?: Record<string, string>;
  boxes?: Record<string, Record<string, import('./freeform').Box>>; renames?: Record<string, string>; hidden_ui?: string[]; canvas?: Record<string, import('./freeform').CanvasItem[]>;
  defs?: import('./defs').Defs; calendar?: import('./defs').CalPrefs; look?: import('./defs').LookPrefs; recent_blocks?: string[];
  editor?: import('../components/editor/toolbar').EditorPrefs;
  default_templates?: Partial<Record<import('./templates').DefaultKey, string>>;
  template_drafts?: Record<string, string>;
  tree_open?: Record<string, boolean>;
  notebooks?: { id: string; name: string }[]; // journal tabs beside the days: free pages
  ai?: { read?: boolean; suggest?: boolean }; // smart help in the journal, each off until allowed
  evening?: { day: string; text: string }; // last night's sentence, shown the next morning
}
export function useHomePrefs() {
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  return {
    ui,
    title: (k: string, d: string) => ui.layout?.home19?.names?.[k]?.trim() || ui.layout?.home?.names?.[k]?.trim() || ui.titles?.[k]?.trim() || d,
    visible: (_k: string) => true, // görünürlük artık ana sayfa düzeninde (layout.home)
    boston: ui.boston !== false,
  };
}
export const bostonTime = (d: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);

// ── Favoriler ve son açılanlar (profiles.ui_prefs: cihazlar arasında eşitlenir) ──
/** Layout writes: applied locally at once, saved one after another (latest wins). While saves are in flight, profile
 *  refetches (own mutation, realtime echo) are skipped so an older server copy never snaps the layout back (jitter). */
let prefsChain: Promise<unknown> = Promise.resolve();
export function usePrefsWriter() {
  const qc = useQueryClient();
  return (f: (ui: UiPrefs) => UiPrefs, record = true) => {
    const cur = qc.getQueryData<Profile>(['profile']);
    if (!cur) return;
    const next = f(cur.ui_prefs ?? {});
    if (record) recordPrefs(cur.ui_prefs ?? {}, next);
    prefsSync.version++;
    qc.setQueryData<Profile>(['profile'], { ...cur, ui_prefs: next });
    prefsSync.pending++;
    prefsChain = prefsChain.then(async () => {
      try {
        const latest = qc.getQueryData<Profile>(['profile'])?.ui_prefs ?? next;
        const { error } = await supabase.from('profiles').update({ ui_prefs: latest }).eq('id', cur.id);
        if (error) throw error;
      } catch (e) { console.error('ui_prefs save', e); if (prefsSync.pending === 1) void qc.invalidateQueries({ queryKey: ['profile'] }); }
      finally { prefsSync.pending--; }
    });
  };
}
export function useFavorites() {
  const ui: UiPrefs = useProfile().data?.ui_prefs ?? {};
  const write = usePrefsWriter();
  const list = ui.favorites ?? [];
  return {
    list,
    isFav: (id: string) => list.some((f) => f.id === id),
    toggle: (r: NavRef) => write((u) => ({ ...u, favorites: (u.favorites ?? []).some((f) => f.id === r.id) ? (u.favorites ?? []).filter((f) => f.id !== r.id) : [...(u.favorites ?? []), r].slice(-24) })),
  };
}
export function useRecentItems() { return (useProfile().data?.ui_prefs?.recent_items ?? []) as NavRef[]; }
/** Açılan öğeyi "son açılanlar"ın başına yazar (zaten başta ise yazmaz). */
export function useTrackRecent(r: NavRef | null) {
  const profile = useProfile();
  const write = usePrefsWriter();
  const key = r ? `${r.id}|${r.label}|${r.icon ?? ''}` : '';
  useEffect(() => {
    if (!r || !profile.data) return;
    const cur = profile.data.ui_prefs?.recent_items ?? [];
    if (cur[0]?.id === r.id && cur[0]?.label === r.label && cur[0]?.icon === r.icon) return;
    write((u) => ({ ...u, recent_items: [r, ...(u.recent_items ?? []).filter((x) => x.id !== r.id)].slice(0, 10) }));
  }, [key, !!profile.data]); // eslint-disable-line react-hooks/exhaustive-deps
}
