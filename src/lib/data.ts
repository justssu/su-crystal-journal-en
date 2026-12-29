// Veri katmanı: tüm ekranlar aynı tabloları okur; değişiklikler Realtime ile her yere yansır.
import { occurrences } from './rrule';
import { comingDays } from './repeats';
import { currentCity, getPref } from './prefs';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, QueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { prefsSync } from './prefsSync';
import { clearOfflineStore } from './offline';
import { setUserData } from './i18n';
import { supabase, sha256, slugify } from './supabase';
import { addDays, dayKeyOf, hhmm, minutesOf, toInstant, todayKey, type DayKey } from './dates';
import type { CalEvent, CalendarEntry, FileRec, Holiday, JournalBlock, JournalDay, Profile, Project, ProjectProgress, Task, ChangeLogRow, Contact, Idea, Interaction, MemoryEntry, Note, PostTarget, ProjectContact, SocialPost, Stage, EntityLink, OppDate, Opportunity, Page, PageBlock } from './types';

export const queryClient = new QueryClient({ defaultOptions: {
  // offlineFirst: çevrimdışıyken önbellekteki (IndexedDB) veri gösterilir; yazmalar her zaman çalışır (kuyruğa düşer)
  queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1, networkMode: 'offlineFirst', gcTime: 7 * 24 * 3600_000 },
  mutations: { networkMode: 'always' },
} });
// development only: lets layout previews swap cached data in the browser without saving anything
if (import.meta.env.DEV) (window as unknown as { __qc: QueryClient }).__qc = queryClient;

async function run<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw error;
  return data as T;
}

// ── Oturum ─────────────────────────────────────────────
/** Forget everything this device cached for the previous account (React Query, IndexedDB, signed links, per-account prefs). */
export async function clearLocalData() {
  void import('./phoneWidget').then((m) => m.clearPhoneWidget());
  queryClient.clear();
  await clearOfflineStore();
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('su:') && k !== 'su:lang').forEach((k) => localStorage.removeItem(k));
    if ('caches' in window) { await caches.delete('su-bg'); await caches.delete('su-small'); }
  } catch { /* storage blocked */ }
}
/** Several people can use one device: when a different account signs in, the previous account's cache is wiped first. */
async function guardAccount(uid: string | null) {
  let last: string | null = null;
  try { last = localStorage.getItem('su-account'); } catch { /* blocked */ }
  if (uid && last && last !== uid) await clearLocalData();
  try { if (uid) localStorage.setItem('su-account', uid); } catch { /* blocked */ }
}
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => { await guardAccount(data.session?.user.id ?? null); setSession(data.session); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'SIGNED_OUT') { void clearLocalData(); setSession(null); return; }
      void guardAccount(s?.user.id ?? null).then(() => setSession(s));
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

// ── Realtime: tablo değişince ilgili sorguları yenile ──
const TABLE_KEYS: Record<string, string[][]> = {
  tasks: [['cal'], ['tasks'], ['year'], ['progress'], ['history']],
  events: [['cal'], ['year']],
  projects: [['projects'], ['progress']],
  journal_days: [['journal']],
  journal_blocks: [['journal']],
  files: [['files'], ['journal']],
  file_links: [['files']],
  reminders: [['reminders']],
  profiles: [['profile']],
  social_posts: [['posts'], ['year'], ['cal']],
  post_targets: [['posts'], ['cal']],
  contacts: [['contacts'], ['year']],
  project_contacts: [['project_contacts']],
  interactions: [['interactions'], ['contacts']],
  project_stages: [['stages']],
  ideas: [['ideas']],
  notes: [['notes']],
  memory_entries: [['memory']],
  notifications: [['notifications']],
  social_accounts: [['social_accounts']],
  pages: [['pages']],
  templates: [['templates']],
  page_blocks: [['blocks']],
  entity_links: [['links']],
  opportunities: [['opps'], ['year']],
  opportunity_dates: [['opps'], ['year'], ['cal']],
  project_opportunities: [['opps']],
  backups: [['backups']],
  automations: [['automations']],
  external_calendars: [['extcal']],
  external_events: [['extcal'], ['cal']],
  inbox_items: [['inbox']],
  artworks: [['artworks']],
  application_kit: [['kit']],
  tags: [['tags']],
  tag_links: [['tags']],
  property_defs: [['propdefs']],
  saved_views: [['views']],
};
// The user's own words are never translated by the EN/TR switch: feed the cached records to the i18n engine.
// Notifications are system messages, so they stay translatable.
// System data (not written by the user) stays translatable: notifications, holidays, weather.
const SYSTEM_DATA = new Set(['notifications', 'holidays', 'weather']);
{
  let tm = 0;
  const feed = () => { tm = 0; setUserData(queryClient.getQueryCache().getAll().filter((q) => !SYSTEM_DATA.has(String(q.queryKey[0]))).map((q) => q.state.data)); };
  queryClient.getQueryCache().subscribe(() => { if (!tm) tm = window.setTimeout(feed, 250); });
}
let kanalNo = 0;
/** tables = only these (the Mac tools); "a,b" so the effect does not begin anew with every drawing */
export function useRealtime(enabled: boolean, tables = '') {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    // phones drop the socket in the background: reconnect and refetch when the app comes back, so a change made
    // on another device (background, profile photo, anything) shows up at once
    let ch: ReturnType<typeof supabase.channel> | null = null, retry = 0, alive = true;
    const connect = () => {
      clearTimeout(retry);
      // the old channel says CLOSED when it goes: only the newest one may ask for a new connection, or it never comes to rest
      const eski = ch, c = supabase.channel(`journal-sync-${++kanalNo}`); ch = c;
      if (eski) void supabase.removeChannel(eski);
      for (const table of tables ? tables.split(',') : Object.keys(TABLE_KEYS)) {
        c.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
          TABLE_KEYS[table].forEach((k) => qc.invalidateQueries({ queryKey: k }));
        });
      }
      c.subscribe((st) => {
        if (!alive || c !== ch) return;
        if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { clearTimeout(retry); retry = window.setTimeout(connect, 3000); }
      });
    };
    const back = () => {
      if (document.visibilityState !== 'visible') return;
      connect();
      void qc.invalidateQueries({ predicate: (q) => !SYSTEM_DATA.has(String(q.queryKey[0])) || q.queryKey[0] === 'notifications' });
    };
    connect();
    document.addEventListener('visibilitychange', back);
    addEventListener('online', back);
    addEventListener('pageshow', back);
    return () => {
      alive = false; clearTimeout(retry);
      document.removeEventListener('visibilitychange', back); removeEventListener('online', back); removeEventListener('pageshow', back);
      if (ch) void supabase.removeChannel(ch);
    };
  }, [enabled, qc, tables]);
}

// ── Profile ─────────────────────────────────────────────
export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const v0 = prefsSync.version;
      const { data: u } = await supabase.auth.getUser();
      const p = await run<Profile>(supabase.from('profiles').select('*').eq('id', u.user!.id).single());
      // a layout save is in flight or happened during this fetch: keep the local layout (server copy may be older)
      if (prefsSync.pending > 0 || prefsSync.version !== v0) {
        const local = queryClient.getQueryData<Profile>(['profile'])?.ui_prefs;
        if (local) return { ...p, ui_prefs: local };
      }
      return p;
    },
  });
}
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Profile>) => {
      const { data: u } = await supabase.auth.getUser();
      return run(supabase.from('profiles').update(patch).eq('id', u.user!.id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

// ── Calendar aralığı ─────────────────────────────────────
type CalOppDate = import('./types').OppDate & { opportunities: { title: string; status: import('./types').OppStatus } | null };
interface CalExtra { id: string; day: DayKey; label: string; kind: 'followup' | 'milestone' | 'project' | 'repeat' | 'ext'; href?: string; color?: string; task?: Task }
export interface CalData { tasks: Task[]; events: CalEvent[]; posts: import('./types').SocialPost[]; oppDates: CalOppDate[]; extras: CalExtra[] }
/** Recurring görevin (ör. 15 günde bir) aralıktaki gelecek örnekleri. */
function projectRepeats(t: Task, from: DayKey, to: DayKey): CalExtra[] {
  return comingDays(t, from, to, todayKey(), occurrences).map((k) => ({ id: `rep-${t.id}-${k}`, day: k, label: `↻ ${t.title}`, kind: 'repeat' as const, task: t }));
}
export function useCalendarRange(from: DayKey, to: DayKey) {
  return useQuery({
    queryKey: ['cal', from, to],
    queryFn: async (): Promise<CalData> => {
      const start = toInstant(from, 0), end = toInstant(addDays(to, 1), 0);
      const [timed, dated, events, posts, oppDates, contacts, stages, projs, repeating, ext] = await Promise.all([
        run<Task[]>(supabase.from('tasks').select('*').is('deleted_at', null).lt('starts_at', end).gte('ends_at', start)),
        run<Task[]>(supabase.from('tasks').select('*').is('deleted_at', null).is('starts_at', null).gte('due_date', from).lte('due_date', to)),
        run<CalEvent[]>(supabase.from('events').select('*').is('deleted_at', null).lt('starts_at', end).gte('ends_at', start)),
        run<import('./types').SocialPost[]>(supabase.from('social_posts').select('*, post_targets(*)').is('deleted_at', null).gte('scheduled_at', start).lt('scheduled_at', end)),
        run<CalOppDate[]>(supabase.from('opportunity_dates').select('*, opportunities!inner(title,status,deleted_at)').is('opportunities.deleted_at', null).gte('day', from).lte('day', to)),
        run<{ id: string; name: string; follow_up_date: string }[]>(supabase.from('contacts').select('id,name,follow_up_date').is('deleted_at', null).gte('follow_up_date', from).lte('follow_up_date', to)),
        run<{ id: string; title: string; due_date: string; project_id: string; projects: { slug: string; title: string }[] | { slug: string; title: string } | null }[]>(supabase.from('project_stages').select('id,title,due_date,project_id,projects(slug,title)').is('deleted_at', null).gte('due_date', from).lte('due_date', to)),
        run<{ id: string; title: string; slug: string; target_date: string }[]>(supabase.from('projects').select('id,title,slug,target_date').is('deleted_at', null).neq('status', 'completed').gte('target_date', from).lte('target_date', to)),
        run<Task[]>(supabase.from('tasks').select('*').is('deleted_at', null).not('rrule', 'is', null).in('status', ['todo', 'doing']).not('due_date', 'is', null)),
        supabase.from('external_events').select('id,title,starts_at,ends_at,all_day,external_calendars!inner(name,color,deleted_at)').is('external_calendars.deleted_at', null).lt('starts_at', end).gte('ends_at', start).limit(1000)
          .then((r) => (r.error ? [] : (r.data ?? []) as unknown as { id: string; title: string; starts_at: string; ends_at: string; all_day: boolean; external_calendars: { name: string; color: string } | null }[])),
      ]);
      const extras: CalExtra[] = [
        ...contacts.map((c) => ({ id: `fu-${c.id}`, day: c.follow_up_date, label: `☺ Follow-up: ${c.name}`, kind: 'followup' as const, href: 'contacts' })),
        ...stages.map((x) => { const pr = Array.isArray(x.projects) ? x.projects[0] : x.projects; return { id: `st-${x.id}`, day: x.due_date, label: `◆ ${x.title}${pr ? ` · ${pr.title}` : ''}`, kind: 'milestone' as const, href: pr ? `projects/${pr.slug}` : undefined }; }),
        ...projs.map((x) => ({ id: `pj-${x.id}`, day: x.target_date, label: `⚑ Goal: ${x.title}`, kind: 'project' as const, href: `projects/${x.slug}` })),
        ...repeating.flatMap((t) => projectRepeats(t, from, to)),
        ...ext.flatMap((x) => {
          const out: CalExtra[] = []; let k = dayKeyOf(x.starts_at); const z = x.all_day ? addDays(dayKeyOf(x.ends_at), -1) : dayKeyOf(x.ends_at);
          for (let i = 0; i < 31 && k <= (z < k ? k : z); i++) { if (k >= from && k <= to) out.push({ id: `ex-${x.id}-${k}`, day: k, label: `${x.all_day ? '' : hhmm(minutesOf(x.starts_at)) + ' '}${x.title}`, kind: 'ext', color: x.external_calendars?.color }); k = addDays(k, 1); }
          return out;
        }),
      ];
      return { tasks: [...timed, ...dated], events, posts, oppDates, extras };
    },
  });
}

/** Yıllık görünüm: v_calendar_entries görünümünden tek sorgu. */
export function useYearEntries(year: number) {
  return useQuery({
    queryKey: ['year', year],
    queryFn: () => run<CalendarEntry[]>(supabase.from('v_calendar_entries').select('*')
      .gte('starts_at', toInstant(`${year}-01-01`, 0)).lt('starts_at', toInstant(`${year + 1}-01-01`, 0))),
  });
}

export function useHolidays(from: DayKey, to: DayKey) {
  const q = useQuery({
    queryKey: ['holidays', from, to],
    staleTime: Infinity,
    queryFn: () => run<Holiday[]>(supabase.from('holidays').select('*').in('country', ['TR', 'US']).gte('day', from).lte('day', to).order('day').limit(5000)),
  });
  const list = (q.data ?? []).filter((h) => h.country === 'TR' || h.country === 'US');
  const byDay = new Map<DayKey, Holiday[]>();
  for (const h of list) byDay.set(h.day, [...(byDay.get(h.day) ?? []), h]);
  return { ...q, list, byDay };
}

// ── Tasks ───────────────────────────────────────────
export function useTasks() {
  return useQuery({
    queryKey: ['tasks', 'all'],
    queryFn: () => run<Task[]>(supabase.from('tasks').select('*').is('deleted_at', null).order('created_at', { ascending: false }).limit(2000)),
  });
}
/** Overdue, bitmemiş görevler (asla kaybolmaz). */
export function useOverdue() {
  return useQuery({
    queryKey: ['tasks', 'overdue'],
    queryFn: async () => {
      const today = todayKey(), nowIso = new Date().toISOString();
      const [a, b] = await Promise.all([
        run<Task[]>(supabase.from('tasks').select('*').is('deleted_at', null).in('status', ['todo', 'doing', 'postponed']).lt('ends_at', nowIso)),
        run<Task[]>(supabase.from('tasks').select('*').is('deleted_at', null).in('status', ['todo', 'doing', 'postponed']).is('starts_at', null).lt('due_date', today)),
      ]);
      return [...a, ...b];
    },
    refetchInterval: 5 * 60_000,
  });
}

function invalidateTasks(qc: ReturnType<typeof useQueryClient>) {
  ['cal', 'tasks', 'year', 'progress'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
}

type TaskInput = Partial<Task> & { title: string; reminderMinutes?: number | null };
export function useSaveTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reminderMinutes, ...t }: TaskInput) => {
      const row = { ...t };
      delete (row as Partial<Task>).created_at; delete (row as Partial<Task>).updated_at;
      const saved = await run<Task>(t.id
        ? supabase.from('tasks').update(row).eq('id', t.id).select().single()
        : supabase.from('tasks').insert(row).select().single());
      if (reminderMinutes != null) {
        await run(supabase.from('reminders').delete().eq('task_id', saved.id).is('sent_at', null).eq('auto', false));
        const base = saved.starts_at ?? (saved.due_date ? toInstant(saved.due_date, 9 * 60) : null);
        if (base && reminderMinutes >= 0) {
          await run(supabase.from('reminders').insert({ task_id: saved.id, remind_at: new Date(new Date(base).getTime() - reminderMinutes * 60000).toISOString() }));
        }
      }
      return saved;
    },
    onSuccess: () => invalidateTasks(qc),
  });
}
export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      if (done) {
        // Marking a future task done moves it to today (and recurring ones count from today): ask first.
        const { data: t } = await supabase.from('tasks').select('due_date,starts_at').eq('id', id).single();
        const day = t?.due_date ?? (t?.starts_at ? dayKeyOf(t.starts_at) : null);
        if (day && day > todayKey()) {
          const tr = localStorage.getItem('su-lang') === 'tr';
          if (!window.confirm(tr ? `Bu görev ${day} tarihli. Bugün yaptın mı? Bugüne işaretlenecek; tekrarlıysa sonraki tarih bugünden sayılacak.` : `This task is planned for ${day}. Did you do it today? It will be marked done today; if it repeats, the next date counts from today.`)) throw new Error(tr ? 'Vazgeçildi' : 'Cancelled');
        }
        return run(supabase.rpc('complete_task', { p_id: id }));
      }
      return run(supabase.rpc('uncomplete_task', { p_id: id }));
    },
    onSuccess: () => invalidateTasks(qc),
  });
}
export function usePostponeTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, starts_at, ends_at, due_date }: { id: string; starts_at: string | null; ends_at: string | null; due_date: string | null }) =>
      run(supabase.rpc('postpone_task', { p_id: id, p_starts: starts_at, p_ends: ends_at, p_due: due_date })),
    onSuccess: () => invalidateTasks(qc),
  });
}
export function useSoftDelete(table: 'tasks' | 'events' | 'projects' | 'journal_blocks' | 'files' | 'social_posts' | 'contacts' | 'ideas' | 'notes' | 'project_stages' | 'interactions') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => run(supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id)),
    onSuccess: () => { invalidateTasks(qc); ['projects', 'journal', 'files', 'posts', 'contacts', 'ideas', 'notes', 'stages', 'interactions'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); },
  });
}

// ── Etkinlikler ────────────────────────────────────────
export function useSaveEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (e: Partial<CalEvent> & { title: string; starts_at: string; ends_at: string }) =>
      run<CalEvent>(e.id ? supabase.from('events').update(e).eq('id', e.id).select().single() : supabase.from('events').insert(e).select().single()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cal'] }); qc.invalidateQueries({ queryKey: ['year'] }); },
  });
}

// ── Projects ───────────────────────────────────────────
export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => run<Project[]>(supabase.from('projects').select('*').is('deleted_at', null).order('updated_at', { ascending: false })),
  });
}
export function useProgress() {
  return useQuery({
    queryKey: ['progress'],
    queryFn: async () => {
      const rows = await run<ProjectProgress[]>(supabase.from('v_project_progress').select('*'));
      return new Map(rows.map((r) => [r.project_id, r]));
    },
  });
}
export function useSaveProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Partial<Project> & { title: string; slug: string }) =>
      run<Project>(p.id ? supabase.from('projects').update(p).eq('id', p.id).select().single() : supabase.from('projects').insert(p).select().single()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); qc.invalidateQueries({ queryKey: ['progress'] }); },
  });
}

// ── Files ───────────────────────────────────────────
export function useFiles() {
  return useQuery({
    queryKey: ['files'],
    queryFn: () => run<FileRec[]>(supabase.from('files').select('*').is('deleted_at', null).order('created_at', { ascending: false })),
  });
}
export function useFileLinks() {
  return useQuery({
    queryKey: ['files', 'links'],
    queryFn: () => run<import('./types').FileLink[]>(supabase.from('file_links').select('*').order('position')),
  });
}

/** Dosyayı bir kez yükler: aynı içerik (sha256) varsa mevcut kaydı döndürür. */
export async function uploadFile(file: File, title = file.name): Promise<{ rec: FileRec; reused: boolean }> {
  const hash = await sha256(file);
  const existing = await run<FileRec[]>(supabase.from('files').select('*').eq('sha256', hash).limit(1));
  if (existing.length) {
    if (existing[0].storage_path && (existing[0] as FileRec & { deleted_at?: string }).deleted_at) {
      await run(supabase.from('files').update({ deleted_at: null }).eq('id', existing[0].id));
    }
    return { rec: existing[0], reused: true };
  }
  const { data: u } = await supabase.auth.getUser();
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
  const path = `${u.user!.id}/${hash.slice(0, 2)}/${hash}.${ext}`;
  const up = await supabase.storage.from('files').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: true });
  if (up.error) throw up.error;
  const rec = await run<FileRec>(supabase.from('files').insert({
    storage_path: path, title, mime: file.type || 'application/octet-stream', size: file.size, sha256: hash,
  }).select().single());
  return { rec, reused: false };
}
export async function linkFile(file_id: string, entity_type: string, entity_id: string) {
  const { error } = await supabase.from('file_links').upsert({ file_id, entity_type, entity_id }, { onConflict: 'file_id,entity_type,entity_id', ignoreDuplicates: true });
  if (error) throw error;
}
/** takes a file off a record; the file itself stays in the gallery */
export async function unlinkFile(file_id: string, entity_type: string, entity_id: string) {
  const { error } = await supabase.from('file_links').delete().eq('file_id', file_id).eq('entity_type', entity_type).eq('entity_id', entity_id);
  if (error) throw error;
}

// Signed file links: requested in batches (one request for a whole gallery instead of one per image) and kept on the device
// for days, so the same URL is reused and the browser serves the image from its own cache: galleries open instantly.
const SIGN_TTL = 7 * 24 * 3600, SIGN_KEEP = 6 * 24 * 3600_000, SIGN_STORE = 'su:signed';
const urlCache = new Map<string, { url: string; exp: number }>((() => {
  try { const now = Date.now(); return (JSON.parse(localStorage.getItem(SIGN_STORE) ?? '[]') as [string, { url: string; exp: number }][]).filter(([, v]) => v.exp > now); } catch { return []; }
})());
let saveT = 0;
const saveUrls = () => { if (saveT) return; saveT = window.setTimeout(() => { saveT = 0; try { localStorage.setItem(SIGN_STORE, JSON.stringify([...urlCache].slice(-1500))); } catch { /* full */ } }, 800); };
let pendingSign: Map<string, { res: (u: string) => void; rej: (e: unknown) => void }[]> | null = null;
async function flushSign() {
  const b = pendingSign!; pendingSign = null;
  const paths = [...b.keys()];
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100);
    const { data, error } = await supabase.storage.from('files').createSignedUrls(chunk, SIGN_TTL);
    chunk.forEach((p) => {
      const hit = data?.find((d) => d.path === p);
      if (hit?.signedUrl) { urlCache.set(p, { url: hit.signedUrl, exp: Date.now() + SIGN_KEEP }); b.get(p)!.forEach((x) => x.res(hit.signedUrl)); }
      else b.get(p)!.forEach((x) => x.rej(error ?? new Error(hit?.error ?? 'File not found.')));
    });
  }
  saveUrls();
}
export async function signedUrl(path: string) {
  const c = urlCache.get(path);
  if (c && c.exp > Date.now()) return c.url;
  return new Promise<string>((res, rej) => {
    if (!pendingSign) { pendingSign = new Map(); setTimeout(() => { void flushSign(); }, 16); }
    const l = pendingSign.get(path) ?? []; l.push({ res, rej }); pendingSign.set(path, l);
  });
}
/** Already-known link (no waiting) — lets images render on the very first frame. */
const cachedUrl = (path?: string | null) => { if (!path) return null; const c = urlCache.get(path); return c && c.exp > Date.now() ? c.url : null; };
export function useSignedUrl(path?: string | null) {
  return useQuery({ queryKey: ['signed', path], enabled: !!path, staleTime: 5 * 24 * 3600_000, initialData: cachedUrl(path) ?? undefined, queryFn: () => signedUrl(path!) });
}

// ── Journal ─────────────────────────────────────────────
export function useJournal(day: DayKey) {
  return useQuery({
    queryKey: ['journal', day],
    queryFn: async () => {
      const days = await run<JournalDay[]>(supabase.from('journal_days').select('*').eq('day', day).limit(1));
      const jd = days[0] ?? null;
      const blocks = jd ? await run<JournalBlock[]>(supabase.from('journal_blocks').select('*').eq('day_id', jd.id).is('deleted_at', null).order('position')) : [];
      return { day: jd, blocks };
    },
  });
}
export async function ensureJournalDay(day: DayKey): Promise<JournalDay> {
  const jd = await run<JournalDay>(supabase.from('journal_days').upsert({ day }, { onConflict: 'owner_id,day' }).select().single());
  if (day === todayKey() && !jd.weather) void enrichJournalDay(jd);
  return jd;
}
/** Günlük kaydı oluşunca: hava durumu (Open-Meteo) ve izin verildiyse konum (şehir adı) journal_days'e yazılır. */
let enriching = '';
export async function enrichJournalDay(jd: JournalDay) {
  if (enriching === jd.id) return; enriching = jd.id;
  try {
    const c = currentCity();
    type W = { city: string; temp: number; label: string; hi: number; lo: number };
    let w = queryClient.getQueryData<W>(['weather', c.name]);
    if (!w) {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FIstanbul&forecast_days=1`);
      const j = await r.json();
      const code = j.current.weather_code as number;
      const label = code <= 1 ? 'Clear' : code <= 3 ? 'Partly cloudy' : code <= 48 ? 'Foggy' : code <= 67 || (code >= 80 && code <= 82) ? 'Rainy' : code <= 86 ? 'Snowy' : 'Stormy';
      w = { city: c.name, temp: Math.round(j.current.temperature_2m), label, hi: Math.round(j.daily.temperature_2m_max[0]), lo: Math.round(j.daily.temperature_2m_min[0]) };
    }
    let place: string | null = null;
    if (getPref('autoPlace', '0') === '1' && 'geolocation' in navigator) place = await locateCity().catch(() => null);
    await supabase.from('journal_days').update({ weather: { temp: w.temp, label: w.label, hi: w.hi, lo: w.lo, city: w.city }, ...(place ? { place } : {}) }).eq('id', jd.id);
    queryClient.invalidateQueries({ queryKey: ['journal'] });
  } catch { /* hava durumu yoksa sessizce geç */ }
}
export function locateCity(): Promise<string | null> {
  return new Promise((res, rej) => navigator.geolocation.getCurrentPosition(async (p) => {
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${p.coords.latitude.toFixed(3)}&longitude=${p.coords.longitude.toFixed(3)}&localityLanguage=en`);
      const j = await r.json();
      res(j.city || j.locality || j.principalSubdivision || null);
    } catch (x) { rej(x); }
  }, rej, { timeout: 9000, maximumAge: 30 * 60_000 }));
}
export function useJournalGoals(from: DayKey, to: DayKey) {
  return useQuery({
    queryKey: ['journal', 'goals', from, to],
    queryFn: () => run<JournalDay[]>(supabase.from('journal_days').select('*').gte('day', from).lte('day', to)),
  });
}

// ══ Faz 2 ══════════════════════════════════════════════

function invalidate(qc: ReturnType<typeof useQueryClient>, ...keys: string[]) { keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] })); }

// ── Social media ───────────────────────────────────────
export function usePosts(filter?: { projectId?: string }) {
  return useQuery({
    queryKey: ['posts', filter?.projectId ?? 'all'],
    queryFn: () => {
      let q = supabase.from('social_posts').select('*, post_targets(*)').is('deleted_at', null);
      if (filter?.projectId) q = q.eq('project_id', filter.projectId);
      return run<SocialPost[]>(q.order('scheduled_at', { ascending: true, nullsFirst: false }).limit(1000));
    },
  });
}
export function usePostsRange(from: DayKey, to: DayKey) {
  return useQuery({
    queryKey: ['posts', 'range', from, to],
    queryFn: () => run<SocialPost[]>(supabase.from('social_posts').select('*, post_targets(*)').is('deleted_at', null)
      .gte('scheduled_at', toInstant(from, 0)).lt('scheduled_at', toInstant(addDays(to, 1), 0)).order('scheduled_at')),
  });
}
type PostInput = Partial<SocialPost> & { title: string; platforms: string[] };
export function useSavePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ platforms, post_targets: _t, ...p }: PostInput) => {
      void _t;
      const row = { ...p }; delete row.created_at; delete row.updated_at;
      const saved = await run<SocialPost>(p.id ? supabase.from('social_posts').update(row).eq('id', p.id).select().single() : supabase.from('social_posts').insert(row).select().single());
      const existing = await run<PostTarget[]>(supabase.from('post_targets').select('*').eq('post_id', saved.id));
      const toRemove = existing.filter((t) => !platforms.includes(t.platform) && t.status !== 'published');
      if (toRemove.length) await run(supabase.from('post_targets').delete().in('id', toRemove.map((t) => t.id)));
      const toAdd = platforms.filter((pl) => !existing.some((t) => t.platform === pl));
      if (toAdd.length) await run(supabase.from('post_targets').insert(toAdd.map((platform) => ({ post_id: saved.id, platform, status: saved.status === 'published' ? 'draft' : saved.status }))));
      // Yayınlanmamış hedeflerin durumu içerikle aynı kalır
      if (saved.status !== 'published') await run(supabase.from('post_targets').update({ status: saved.status }).eq('post_id', saved.id).neq('status', 'published'));
      return saved;
    },
    onSuccess: () => invalidate(qc, 'posts', 'year', 'cal'),
  });
}
export function useMarkPublished() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ targetId, url }: { targetId: string; url: string }) => run(supabase.rpc('mark_target_published', { p_target: targetId, p_url: url })),
    onSuccess: () => invalidate(qc, 'posts', 'year'),
  });
}

// ── Contacts ────────────────────────────────────────────
export function useContacts() {
  return useQuery({ queryKey: ['contacts'], queryFn: () => run<Contact[]>(supabase.from('contacts').select('*').is('deleted_at', null).order('name')) });
}
export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (c: Partial<Contact> & { name: string }) => {
      const row = { ...c }; delete row.created_at;
      return run<Contact>(c.id ? supabase.from('contacts').update(row).eq('id', c.id).select().single() : supabase.from('contacts').insert(row).select().single());
    },
    onSuccess: () => invalidate(qc, 'contacts', 'year'),
  });
}
export function useInteractions(by: { contactId?: string; projectId?: string }) {
  return useQuery({
    queryKey: ['interactions', by.contactId ?? '', by.projectId ?? ''],
    queryFn: () => {
      let q = supabase.from('interactions').select('*').is('deleted_at', null);
      if (by.contactId) q = q.eq('contact_id', by.contactId);
      if (by.projectId) q = q.eq('project_id', by.projectId);
      return run<Interaction[]>(q.order('occurred_at', { ascending: false }).limit(300));
    },
  });
}
export function useSaveInteraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (i: Partial<Interaction> & { contact_id: string; summary: string }) => run<Interaction>(supabase.from('interactions').insert(i).select().single()),
    onSuccess: () => invalidate(qc, 'interactions', 'contacts'),
  });
}
export function useProjectContacts() {
  return useQuery({ queryKey: ['project_contacts'], queryFn: () => run<ProjectContact[]>(supabase.from('project_contacts').select('*')) });
}

// ── Ideas ve notlar ─────────────────────────────────
export function useIdeas() {
  return useQuery({ queryKey: ['ideas'], queryFn: () => run<Idea[]>(supabase.from('ideas').select('*').is('deleted_at', null).order('updated_at', { ascending: false })) });
}
export function useNotes(projectId: string) {
  return useQuery({ queryKey: ['notes', projectId], queryFn: () => run<Note[]>(supabase.from('notes').select('*').eq('project_id', projectId).is('deleted_at', null).order('created_at', { ascending: false })) });
}

// ── Project workspace ────────────────────────────────
export function useStages(projectId: string) {
  return useQuery({ queryKey: ['stages', projectId], queryFn: () => run<Stage[]>(supabase.from('project_stages').select('*').eq('project_id', projectId).is('deleted_at', null).order('position')) });
}
export function useMemory(projectId: string) {
  return useQuery({ queryKey: ['memory', projectId], queryFn: () => run<MemoryEntry[]>(supabase.from('memory_entries').select('*').eq('project_id', projectId).order('created_at', { ascending: false })) });
}
export function useProjectHistory(projectId: string) {
  return useQuery({
    queryKey: ['history', projectId],
    queryFn: () => run<ChangeLogRow[]>(supabase.from('change_log').select('*')
      .or(`row_id.eq.${projectId},after->>project_id.eq.${projectId},before->>project_id.eq.${projectId}`)
      .order('at', { ascending: false }).limit(200)),
  });
}

/** Basit kayıt işlemleri (ekle / güncelle / yumuşak sil) için genel yardımcı. */
export function useRowMutation(table: string, keys: string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ op, id, row }: { op: 'insert' | 'update' | 'delete' | 'hard_delete'; id?: string; row?: Record<string, unknown> }) => {
      if (op === 'insert') return run(supabase.from(table).insert(row!).select().single());
      if (op === 'update') return run(supabase.from(table).update(row!).eq('id', id!).select().single());
      if (op === 'delete') return run(supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id!));
      return run(supabase.from(table).delete().eq('id', id!));
    },
    onSuccess: () => invalidate(qc, ...keys),
  });
}

export const useSoftDeletePost = () => useSoftDelete('social_posts');

// ══ Gelişmiş projeler + Faz 3 ══════════════════════════
export function usePages(projectId: string) {
  return useQuery({ queryKey: ['pages', projectId], queryFn: () => run<Page[]>(supabase.from('pages').select('*').eq('project_id', projectId).is('deleted_at', null).order('position')) });
}
export function useAllPages() {
  return useQuery({ queryKey: ['pages', 'all'], queryFn: () => run<Page[]>(supabase.from('pages').select('id,project_id,title,icon,parent_id,position,updated_at,artwork_key,journal_day').is('deleted_at', null)) });
}
/** Günlük sayfası (Day.tsx): o güne ait pages kaydı. */
export function useJournalPage(day: DayKey) {
  return useQuery({ queryKey: ['pages', 'journal', day], queryFn: async () => (await run<Page[]>(supabase.from('pages').select('*').eq('journal_day', day).is('deleted_at', null).limit(1)))[0] ?? null });
}
export async function ensureJournalPage(day: DayKey, title: string, /** the number it should get if it is new */ id: string = crypto.randomUUID()): Promise<Page> {
  const { data } = await supabase.from('pages').select('*').eq('journal_day', day).limit(1); const eski = (data as Page[] | null)?.[0];
  if (eski && !eski.deleted_at) return eski;
  // a day she threw away stays in the trash as an ordinary page, and the day begins anew (before, new words went into the thrown away page and were gone)
  if (eski) await run(supabase.from('pages').update({ journal_day: null }).eq('id', eski.id));
  return run<Page>(supabase.from('pages').upsert({ id, journal_day: day, title, icon: '📔', project_id: null, position: 0 }, { onConflict: 'id' }).select().single());
}
/** Sayfanın adresi: projede ise proje sekmesi, değilse /pages. */
export function pageHref(pg: { id: string; project_id: string | null; journal_day?: string | null } | undefined, projects: Project[] | undefined) {
  if (!pg) return '/pages';
  if (pg.journal_day) return `/day/${pg.journal_day}`;
  const p = pg.project_id ? projects?.find((x) => x.id === pg.project_id) : undefined;
  return p ? `/projects/${p.slug}/pages/${pg.id}` : `/pages/${pg.id}`;
}
export function usePageBlocks(pageId: string | null) {
  return useQuery({ queryKey: ['blocks', pageId], enabled: !!pageId, queryFn: () => run<PageBlock[]>(supabase.from('page_blocks').select('*').eq('page_id', pageId!).order('position')) });
}
export function useEntityLinks() {
  return useQuery({ queryKey: ['links'], queryFn: () => run<EntityLink[]>(supabase.from('entity_links').select('*').limit(5000)) });
}
export function useOpportunities() {
  return useQuery({ queryKey: ['opps', 'list'], queryFn: () => run<Opportunity[]>(supabase.from('opportunities').select('*').is('deleted_at', null).order('created_at', { ascending: false })) });
}
export function useOppDates() {
  return useQuery({ queryKey: ['opps', 'dates'], queryFn: () => run<OppDate[]>(supabase.from('opportunity_dates').select('*').order('day')) });
}
export function useProjectOpps() {
  return useQuery({ queryKey: ['opps', 'links'], queryFn: () => run<{ id: string; project_id: string; opportunity_id: string }[]>(supabase.from('project_opportunities').select('*')) });
}
/** Dosyayı projeye galeriye ekler (sonuna). */
export async function addToGallery(fileId: string, projectId: string) {
  const { data } = await supabase.from('file_links').select('position').eq('entity_type', 'project').eq('entity_id', projectId).order('position', { ascending: false }).limit(1);
  const pos = (data?.[0]?.position ?? 0) + 1;
  const { error } = await supabase.from('file_links').upsert({ file_id: fileId, entity_type: 'project', entity_id: projectId, position: pos }, { onConflict: 'file_id,entity_type,entity_id', ignoreDuplicates: true });
  if (error) throw error;
}

/** Birden çok dosyayı projenin galerisine ekler (zaten varsa atlar). */
export async function addManyToGallery(fileIds: string[], projectId: string) {
  for (const id of fileIds) await addToGallery(id, projectId);
}
/** Dosyaları projenin galerisinden çıkarır (dosya silinmez). */
export async function removeFromProject(fileIds: string[], projectId: string) {
  if (!fileIds.length) return;
  const { error } = await supabase.from('file_links').delete().eq('entity_type', 'project').eq('entity_id', projectId).in('file_id', fileIds);
  if (error) throw error;
}
/** Move: kaynak projeden çıkarır, hedefe ekler. */
export async function moveFiles(fileIds: string[], fromProjectId: string | null, toProjectId: string) {
  await addManyToGallery(fileIds, toProjectId);
  if (fromProjectId && fromProjectId !== toProjectId) await removeFromProject(fileIds, fromProjectId);
}
/** Dosyaları Files'dan da kaldırır (yumuşak silme; bağlantılar kalır, ama dosya hiçbir yerde listelenmez). */
export async function softDeleteFiles(fileIds: string[]) {
  if (!fileIds.length) return;
  const { error } = await supabase.from('files').update({ deleted_at: new Date().toISOString() }).in('id', fileIds);
  if (error) throw error;
}
/** Hızlı yeni proje: yalnız ad ile. */
export async function createQuickProject(title: string): Promise<Project> {
  const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
  return run<Project>(supabase.from('projects').insert({ title: title.trim(), slug }).select().single());
}

// ══ Faz 4 ══════════════════════════════════════════════
interface AppNotification { id: string; kind: string; title: string; body: string | null; url: string | null; read_at: string | null; created_at: string }
interface SocialAccount { id: string; platform: string; account_name: string | null; status: 'connected' | 'needs_reauth' | 'error'; connected_at: string }
export function useNotifications() {
  return useQuery({ queryKey: ['notifications'], queryFn: () => run<AppNotification[]>(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(60)) });
}
export function useSocialAccounts() {
  return useQuery({ queryKey: ['social_accounts'], queryFn: () => run<SocialAccount[]>(supabase.from('social_accounts').select('id,platform,account_name,status,connected_at')) });
}

/** A quickly written idea: the first line is its title, the rest its text. */
export async function saveQuickIdea(text: string, gorsel: FileRec[] = []) {
  const [first, ...rest] = text.trim().split('\n');
  const { data, error } = await supabase.from('ideas').insert({ title: first.slice(0, 200) || gorsel[0]?.title || '', body: rest.join('\n').trim() || null, category: 'art' }).select('id').single();
  if (error) throw error;
  for (const f of gorsel) await linkFile(f.id, 'idea', data.id);
}
