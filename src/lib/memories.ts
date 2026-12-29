// "On this day": what she wrote, felt, finished and photographed on the same day of earlier years (and months, while the journal is young).
import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';
import { addDays, addMonths, dayKeyOf, daysInMonth, isLeap, isValidKey, key, parseKey, todayKey, type DayKey } from './dates';
import { MONTH_WORDS } from './dateParse';
import { useFiles, useIdeas, useTasks } from './data';
import type { FileRec } from './types';

export type Ago = { day: DayKey; unit: 'year' | 'month' | 'week'; n: number };
const YEARS = 20;
/** the same day of earlier years; 28 February also brings back the 29ths, which have no day of their own in most years */
export function sameDays(day: DayKey, years = YEARS): Ago[] {
  const { y, m, d } = parseKey(day), out: Ago[] = [];
  for (let n = 1; n <= years; n++) {
    if (d <= daysInMonth(y - n, m)) out.push({ day: key(y - n, m, d), unit: 'year', n });
    if (m === 1 && d === 28 && !isLeap(y) && isLeap(y - n)) out.push({ day: key(y - n, 1, 29), unit: 'year', n });
  }
  return out;
}
export const nearDays = (day: DayKey): Ago[] => [...[6, 3, 1].map((n) => ({ day: addMonths(day, -n), unit: 'month' as const, n })), { day: addDays(day, -7), unit: 'week', n: 1 }];

/** the words of a line without its format marks */
export function plainWords(s: string): string {
  let t = s.replace(/\[\[[^|\]]*\|([^\]]*)\]\]/g, '$1'), was = '';
  while (t !== was) { was = t; t = t.replace(/\{[chd]:[^|{}]*\|([^{}]*)\}/g, '$1'); }
  return t.replace(/\*\*|__u__|~~|==|`/g, '').trim();
}
/** #words written inside a text, each once */
export function hashWords(texts: string[]): string[] {
  const out = new Map<string, string>();
  for (const t of texts) for (const m of plainWords(t).matchAll(/(?:^|[\s(,;])#([\p{L}\p{N}][\p{L}\p{N}_-]{1,39})/gu)) if (/\p{L}/u.test(m[1]) && !out.has(m[1].toLocaleLowerCase('tr'))) out.set(m[1].toLocaleLowerCase('tr'), m[1]);
  return [...out.values()];
}

type Past = { kind: 'day'; day: DayKey } | { kind: 'month'; ym: string } | { kind: 'memories' };
/** a day of the past typed into the search, Turkish or English: "24 aralık 2025", "dec 24", "2 yıl önce", "last month", "geçen yıl bugün" */
export function parsePast(input: string, today: DayKey = todayKey()): Past | null {
  const raw = input.trim().replace(/[,]/g, ' ').replace(/\s+/g, ' ');
  return parseIn(raw.toLocaleLowerCase('tr'), today) ?? parseIn(raw.toLowerCase(), today);
}
function parseIn(s: string, today: DayKey): Past | null {
  const D = (day: DayKey): Past | null => (isValidKey(day) ? { kind: 'day', day } : null), M = (day: DayKey): Past => ({ kind: 'month', ym: day.slice(0, 7) });
  if (/^(geçen (yıl|sene) bugün|geçmişte bugün|last year today|on this day|this day last year)$/.test(s)) return { kind: 'memories' };
  if (/^(bugün|today)$/.test(s)) return D(today);
  if (/^(dün|yesterday)$/.test(s)) return D(addDays(today, -1));
  if (/^(geçen hafta|last week)$/.test(s)) return D(addDays(today, -7));
  if (/^(geçen ay|last month)$/.test(s)) return M(addMonths(today, -1));
  let m = s.match(/^(\d{1,3}) (gün|hafta|ay|yıl|sene|days?|weeks?|months?|years?) (önce|ago)$/);
  if (m) { const n = Number(m[1]), u = m[2]; return D(/^(gün|day)/.test(u) ? addDays(today, -n) : /^(hafta|week)/.test(u) ? addDays(today, -7 * n) : addMonths(today, -n * (/^(ay|month)/.test(u) ? 1 : 12))); }
  const exact = D(s); if (exact) return exact;
  const { y } = parseKey(today);
  // without a year: the last time that day came round
  const last = (mo: number, d: number, yr?: string): Past | null => { if (yr) return D(key(Number(yr), mo, d)); for (let k = y; k > y - 8; k--) { const x = key(k, mo, d); if (isValidKey(x) && x <= today) return D(x); } return null; };
  if ((m = s.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?$/))) return Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[1]) ? last(Number(m[2]) - 1, Number(m[1]), m[3]) : null;
  const w = (x: string) => (Object.hasOwn(MONTH_WORDS, x) ? MONTH_WORDS[x] : -1);
  if ((m = s.match(/^(\d{1,2}) (\p{L}+)(?: (\d{4}))?$/u)) && w(m[2]) >= 0 && Number(m[1])) return last(w(m[2]), Number(m[1]), m[3]);
  if ((m = s.match(/^(\p{L}+) (\d{1,2})(?: (\d{4}))?$/u)) && w(m[1]) >= 0 && Number(m[2])) return last(w(m[1]), Number(m[2]), m[3]);
  if ((m = s.match(/^(\p{L}+) (\d{4})$/u)) && w(m[1]) >= 0) return M(key(Number(m[2]), w(m[1]), 1));
  if (s.length >= 4 && w(s) >= 0) { const x = key(y, w(s), 1); return M(x <= today ? x : key(y - 1, w(s), 1)); }
  return null;
}

export interface Memory { day: DayKey; pageId: string | null; text: string; words: number; ink: boolean; mood: string | null; goal: string | null; photos: FileRec[]; done: string[]; ideas: string[]; events: string[] }
type Raw = Pick<Memory, 'day' | 'pageId' | 'text' | 'words' | 'ink' | 'mood' | 'goal' | 'events'> & { fileIds: string[] };
const ok = <T,>({ data, error }: { data: T | null; error: unknown }): T => { if (error) throw error; return data as T; };

async function load(days: DayKey[]): Promise<Raw[]> {
  const span = days.map((d) => `and(starts_at.gte.${d}T00:00:00+03:00,starts_at.lt.${addDays(d, 1)}T00:00:00+03:00)`).join(',');
  const [pages, jd, ev] = await Promise.all([
    supabase.from('pages').select('id,journal_day').in('journal_day', days).is('deleted_at', null).then((r) => ok(r) as { id: string; journal_day: string }[]),
    supabase.from('journal_days').select('id,day,mood,goal').in('day', days).then((r) => ok(r) as { id: string; day: string; mood: string | null; goal: string | null }[]),
    supabase.from('events').select('title,starts_at').is('deleted_at', null).or(span).limit(200).then((r) => ok(r) as { title: string; starts_at: string }[]),
  ]);
  const pid = pages.map((p) => p.id), jid = jd.map((j) => j.id);
  // the strokes of a drawing are heavy: only whether there is one is asked for
  const [bl, old, fl] = await Promise.all([
    pid.length ? supabase.from('page_blocks').select('page_id,type,file_id,text:content->>text,ink:content->>ink').in('page_id', pid).order('position').limit(1000).then((r) => ok(r) as unknown as { page_id: string; type: string; file_id: string | null; text: string | null; ink: string | null }[]) : [],
    jid.length ? supabase.from('journal_blocks').select('day_id,title,body,file_id').in('day_id', jid).is('deleted_at', null).order('position').then((r) => ok(r) as { day_id: string; title: string | null; body: string | null; file_id: string | null }[]) : [],
    jid.length ? supabase.from('file_links').select('file_id,entity_id').eq('entity_type', 'journal_day').in('entity_id', jid).then((r) => ok(r) as { file_id: string; entity_id: string }[]) : [],
  ]);
  return days.map((day) => {
    const p = pages.find((x) => x.journal_day === day), j = jd.find((x) => x.day === day), b = bl.filter((x) => x.page_id === p?.id), o = old.filter((x) => x.day_id === j?.id);
    const lines = [...b.filter((x) => x.type !== 'h1' && x.type !== 'code').map((x) => plainWords(x.text ?? '')), ...o.map((x) => plainWords(x.body ?? x.title ?? ''))].filter(Boolean), all = lines.join('\n');
    return { day, pageId: p?.id ?? null, text: all.slice(0, 1200), words: all.split(/\s+/).filter(Boolean).length, ink: b.some((x) => x.ink === 'true'), mood: j?.mood ?? null, goal: j?.goal ?? null, events: ev.filter((e) => dayKeyOf(e.starts_at) === day).map((e) => e.title),
      fileIds: [...b, ...o, ...fl.filter((x) => x.entity_id === j?.id)].map((x) => x.file_id).filter(Boolean) as string[] };
  });
}
/** everything kept about these days; a day with nothing in it is left out */
export function useMemories(days: DayKey[]) {
  const q = useQuery({ queryKey: ['pages', 'memories', days.join()], enabled: days.length > 0, queryFn: () => load(days) }), files = useFiles(), tasks = useTasks(), ideas = useIdeas();
  const list: Memory[] = (q.data ?? []).map(({ fileIds, ...r }) => ({ ...r,
    photos: (files.data ?? []).filter((f) => f.mime.startsWith('image/') && (fileIds.includes(f.id) || dayKeyOf(f.created_at) === r.day)).sort((a, b) => Number(fileIds.includes(b.id)) - Number(fileIds.includes(a.id))),
    done: (tasks.data ?? []).filter((t) => t.status === 'done' && t.completed_at && dayKeyOf(t.completed_at) === r.day).map((t) => t.title),
    ideas: (ideas.data ?? []).filter((i) => dayKeyOf(i.created_at) === r.day).map((i) => i.title),
  })).filter((m) => m.text || m.ink || m.mood || m.goal || m.photos.length || m.done.length || m.ideas.length || m.events.length);
  return { list, isLoading: q.isLoading, error: q.error };
}
/** the years first; the last months and week only stand in while no earlier year has anything */
export function useOnThisDay(day: DayKey) {
  const years = sameDays(day), near = nearDays(day), all = [...years, ...near], m = useMemories(all.map((a) => a.day));
  const withAgo = (l: Ago[]) => l.flatMap((a) => { const x = m.list.find((k) => k.day === a.day); return x ? [{ ago: a, m: x }] : []; });
  const y = withAgo(years);
  return { ...m, years: y, near: withAgo(near), best: y.length ? y : withAgo(near) };
}
