// Where a recording lives. The moment she stops, the sound is written on this device (IndexedDB "su-ses"); only when it has safely arrived in her
// files, and hangs where it was recorded, is this copy let go. No network, a full server, a closed window: it waits here and is sent later.
import { useEffect, useMemo, useReducer } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ensureJournalPage, linkFile, queryClient, uploadFile } from '../../lib/data';
import { formatLong } from '../../lib/dates';
import { getLang } from '../../lib/i18n';
import { platform } from '../../lib/platform';
import { supabase } from '../../lib/supabase';
import type { FileRec } from '../../lib/types';

/** records that can carry pictures and recordings */
export type EkTur = 'idea' | 'task' | 'note' | 'event' | 'contact' | 'interaction';
/** where the recording belongs; null = its idea or task has not been saved yet */
export type Hedef =
  | { k: 'bag'; type: EkTur; id: string }
  | { k: 'fikir'; id: string; project_id?: string | null }
  | { k: 'not'; id: string; project_id: string }
  | { k: 'sayfa'; page_id: string; pos?: number }
  | { k: 'gun'; day: string }
  | { k: 'kutu' };
export type Ses = { id: string; uid: string; blob: Blob; sure: number; dalga: string; ad: string; at: number; hedef: Hedef | null; taslak: boolean; hata?: boolean };

export const kimlik = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)));
const uzanti = (m: string) => (/mp4|m4a|aac/.test(m) ? 'm4a' : /ogg/.test(m) ? 'ogg' : 'webm');
export const sesAdi = (at = new Date()) => { const tr = getLang() === 'tr', s = (o: Intl.DateTimeFormatOptions) => at.toLocaleString(tr ? 'tr-TR' : 'en-GB', { timeZone: 'Europe/Istanbul', ...o }); return `${tr ? 'Ses kaydı' : 'Voice recording'}, ${s({ day: 'numeric', month: 'short' })} ${s({ hour: '2-digit', minute: '2-digit' }).replace(':', '.')}`; };

// ── the copy on this device ──
let dbp: Promise<IDBDatabase> | null = null;
const db = () => (dbp ??= new Promise((ok, no) => { const r = indexedDB.open('su-ses', 1); r.onupgradeneeded = () => r.result.createObjectStore('ses', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const is = async <T,>(m: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await db(); return new Promise<T>((ok, no) => { const t = d.transaction('ses', m), r = f(t.objectStore('ses')); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
const hafiza = new Set<string>(); let liste: Ses[] = [], ben = ''; const dinleyen = new Set<() => void>(), haber = () => dinleyen.forEach((f) => f());
// the sound is stored as plain bytes: some WebKit stores refuse a Blob
type Kutu = Omit<Ses, 'blob'> & { bayt: ArrayBuffer; tip: string };
const koy = async (s: Ses) => { liste = [...liste.filter((x) => x.id !== s.id), s]; haber(); const { blob, ...y } = s, bayt = await blob.arrayBuffer(); await is('readwrite', (o) => o.put({ ...y, bayt, tip: blob.type })); };
export const sesSil = async (id: string) => { liste = liste.filter((x) => x.id !== id); haber(); await is('readwrite', (o) => o.delete(id)).catch(() => undefined); };

/** what to tell her (set by the panel) */
let soyle: (m: 'bekliyor' | 'hafiza') => void = () => undefined; const soylendi = new Set<string>();
export const sesSoyle = (f: typeof soyle) => { soyle = f; };

export async function sesKoy(s: Omit<Ses, 'uid' | 'id'>): Promise<Ses> {
  const { data } = await supabase.auth.getSession(); ben = data.session?.user.id ?? ben; const y = { ...s, id: kimlik(), uid: ben };
  try { await koy(y); } catch { hafiza.add(y.id); soyle('hafiza'); } return y;
}
/** she keeps it: it goes to its place as soon as it can */
export async function sesYolla(id: string, hedef: Hedef | null) { const s = liste.find((x) => x.id === id); if (!s) return; await koy({ ...s, hedef, taslak: false }).catch(() => undefined); if (hedef) void gonder(); }
export async function sesGeri(s: Ses) { await koy({ ...s, taslak: false }).catch(() => undefined); void gonder(); }

let mesgul = false, saat = 0;
const olur = async (q: PromiseLike<{ error: unknown }>) => { const { error } = await q; if (error) throw error; };
async function yerine(s: Ses, dosya: string) {
  const h = s.hedef!;
  if (h.k === 'bag') return linkFile(dosya, h.type, h.id);
  if (h.k === 'fikir') return linkFile(dosya, 'idea', h.id);
  if (h.k === 'not') return linkFile(dosya, 'note', h.id);
  // the row carries the recording's own id: sent twice, it is still written once
  if (h.k === 'kutu') return olur(supabase.from('inbox_items').upsert({ id: s.id, kind: 'file', file_id: dosya, text: null, source: 'quick' }, { onConflict: 'id', ignoreDuplicates: true }));
  const sayfa = h.k === 'sayfa' ? h.page_id : (await ensureJournalPage(h.day, formatLong(h.day))).id; let pos = h.k === 'sayfa' ? h.pos : undefined;
  if (pos == null) { const { data, error } = await supabase.from('page_blocks').select('position').eq('page_id', sayfa).order('position', { ascending: false }).limit(1); if (error) throw error; pos = Math.floor(data?.[0]?.position ?? 0) + 1; }
  return olur(supabase.from('page_blocks').upsert({ id: s.id, page_id: sayfa, type: 'file', content: {}, file_id: dosya, position: pos }, { onConflict: 'id', ignoreDuplicates: true }));
}
async function bir(s: Ses) {
  const h = s.hedef!;
  // another window may have sent it already
  try { if (!(await is('readonly', (o) => o.get(s.id)))) { if (!hafiza.has(s.id)) return void sesSil(s.id); } } catch { /* only in memory */ }
  if (h.k === 'fikir') await olur(supabase.from('ideas').upsert({ id: h.id, title: s.ad, category: 'art', ...(h.project_id ? { project_id: h.project_id } : {}) }, { onConflict: 'id', ignoreDuplicates: true }));
  if (h.k === 'not') await olur(supabase.from('notes').upsert({ id: h.id, title: s.ad, kind: 'note', project_id: h.project_id }, { onConflict: 'id', ignoreDuplicates: true }));
  const { rec } = await uploadFile(new File([s.blob], `${s.ad}.${uzanti(s.blob.type)}`, { type: s.blob.type }), s.ad);
  await yerine(s, rec.id); dalgaYaz(rec.id, s.sure, s.dalga);
  await Promise.all(['files', 'ideas', 'notes', 'inbox', 'blocks', 'pages', 'journal'].map((k) => queryClient.invalidateQueries({ queryKey: [k] }).catch(() => undefined)));
  await sesSil(s.id); // only now, when it can be seen in its place
}
export async function gonder(): Promise<void> {
  if (mesgul) return; mesgul = true; clearTimeout(saat);
  const tur = async () => { for (const s of liste.filter((x) => x.hedef && !x.taslak && x.uid === ben)) { try { if (!navigator.onLine) throw new Error('offline'); await bir(s); } catch { if (!liste.some((x) => x.id === s.id)) continue; liste = liste.map((x) => (x.id === s.id ? { ...x, hata: true } : x)); haber(); if (!soylendi.has(s.id)) { soylendi.add(s.id); soyle('bekliyor'); } } } };
  try { await tur(); } finally { mesgul = false; }
  const kalan = liste.filter((x) => x.hedef && !x.taslak && x.uid === ben); if (kalan.some((x) => !x.hata)) return gonder(); if (kalan.length) saat = window.setTimeout(() => void gonder(), 60_000);
}
/** at the start: whatever is still here is sent; a recording whose window was closed before she decided is kept, in the Inbox */
export async function sesBaslat(uid: string) {
  ben = uid; const eski: Ses[] = (await is('readonly', (o) => o.getAll() as IDBRequest<Kutu[]>).catch(() => [] as Kutu[])).map(({ bayt, tip, ...y }) => ({ ...y, blob: new Blob([bayt], { type: tip }) })), simdi = Date.now();
  liste = [...eski.map((s) => ((s.taslak || !s.hedef) && simdi - s.at > (platform === 'ios' ? 0 : 30 * 60_000) ? { ...s, taslak: false, hedef: s.hedef ?? { k: 'kutu' as const } } : s)), ...liste.filter((x) => !eski.some((e) => e.id === x.id))]; haber(); void gonder();
}
if (typeof window !== 'undefined') window.addEventListener('online', () => void gonder());

/** recordings that are still only on this device */
export function useBekleyen(f: (h: Hedef) => boolean): Ses[] { const [, t] = useReducer((n: number) => n + 1, 0); useEffect(() => { dinleyen.add(t); return () => { dinleyen.delete(t); }; }, []); return liste.filter((s) => s.uid === ben && !s.taslak && s.hedef && f(s.hedef)); }
export const useYerel = (ids: string[]) => { const [, t] = useReducer((n: number) => n + 1, 0); useEffect(() => { dinleyen.add(t); return () => { dinleyen.delete(t); }; }, []); return liste.filter((s) => ids.includes(s.id)); };

/** the recordings that hang on ideas, tasks and notes */
type Bag = { file_id: string; entity_type: string; entity_id: string; files: FileRec };
/** a file she recorded here (not music she put in) */
export const kendiSesi = (f: { title: string } | undefined) => !!f && /^(Ses kaydı|Voice recording), /.test(f.title);
const useBaglar = () => useQuery({ queryKey: ['files', 'ses'], queryFn: async () => { const { data, error } = await supabase.from('file_links').select('file_id,entity_type,entity_id,files!inner(*)').in('entity_type', ['idea', 'task', 'note', 'event', 'contact', 'interaction']).like('files.mime', 'audio/%').is('files.deleted_at', null).order('created_at'); if (error) throw error; return (data as unknown as Bag[]).filter((b) => b.files); } });
/** which ideas have a sound */
export function useSesliler(type: EkTur): Set<string> { const q = useBaglar(); return useMemo(() => new Set((q.data ?? []).filter((b) => b.entity_type === type).map((b) => b.entity_id)), [q.data, type]); }
export function useSesler(type: EkTur, id: string | undefined): FileRec[] {
  const q = useBaglar();
  return useMemo(() => (id ? (q.data ?? []).filter((b) => b.entity_type === type && b.entity_id === id).map((b) => b.files) : []), [q.data, type, id]);
}

// ── the picture of a sound: 48 heights as letters, remembered here so that a list of recordings needs nothing from the network ──
const N = 48, KEY = 'su:dalga'; type Iz = Record<string, [number, string]>; let iz: Iz | null = null;
const izler = (): Iz => (iz ??= ((): Iz => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } })());
export const dalgaOku = (id: string): [number, string] | undefined => izler()[id];
export function dalgaYaz(id: string, sure: number, d: string) { const m = izler(); m[id] = [Math.round(sure * 10) / 10, d]; const k = Object.keys(m); if (k.length > 400) k.slice(0, 100).forEach((x) => delete m[x]); try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* full */ } }
export function dalgaYap(v: ArrayLike<number>): string { if (!v.length) return ''; const out: number[] = []; for (let i = 0; i < N; i++) { const a = Math.floor((i * v.length) / N), b = Math.max(a + 1, Math.floor(((i + 1) * v.length) / N)); let m = 0; for (let j = a; j < b && j < v.length; j++) m = Math.max(m, Math.abs(v[j])); out.push(m); } const t = Math.max(...out, 1e-4); return out.map((x) => Math.round((x / t) * 35).toString(36)).join(''); }
export async function dalgaCoz(url: string): Promise<[number, string] | null> { try { const r = await fetch(url), b = await r.arrayBuffer(); if (b.byteLength > 14e6) return null; const a = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(b), d = a.getChannelData(0), k = Math.max(1, Math.floor(d.length / 4800)), v: number[] = []; for (let i = 0; i < d.length; i += k) { let m = 0; for (let j = i; j < i + k && j < d.length; j += 7) m = Math.max(m, Math.abs(d[j])); v.push(m); } return [a.duration, dalgaYap(v)]; } catch { return null; } }
