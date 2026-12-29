// Finds the place of a thought with simple rules on this device: a day or a doing → tasks, a maybe → ideas, a feeling → today's journal.
import { ensureJournalPage } from '../lib/data';
import { formatLong, todayKey, toInstant } from '../lib/dates';
import { parseDateText } from '../lib/dateParse';
import { supabase } from '../lib/supabase';
import type { Contact, Project } from '../lib/types';

export type Kind = 'task' | 'idea' | 'journal';
export type Place = { type: Kind; id: string; day?: string; sub?: string };
const FIKIR = /(^|\s)(fikir|çizsem|çizmek|yapsam|olsa|hayal|seri(si)?|tasarla|idea|what if|draw|sketch|imagine|series)/i, HIS = /(hissed|çok iyi|güzeldi|yoruldum|mutluyum|üzgün|özledim|iyi geldi|i feel|felt|was (so |very )?(good|nice|hard)|tired|happy|grateful)/i, YAP = /(^|\s)(ara|al|gönder|yaz|ver|öde|call|buy|send|pay)(\s|$)/i;
export function whereTo(t: string): Kind { if (FIKIR.test(t)) return 'idea'; if (HIS.test(t) && !YAP.test(t)) return 'journal'; return 'task'; }
export const TABLE: Record<Kind, string> = { task: 'tasks', idea: 'ideas', journal: 'page_blocks' };
/** writes the thought where it belongs and says where that is */
export async function placeThought(text: string, kind: Kind, projects: Project[], contacts: Contact[]): Promise<Place> {
  const one = async (q: PromiseLike<{ data: unknown; error: unknown }>) => { const { data, error } = await q; if (error) throw error; return (data as { id: string }).id; }, low = text.toLocaleLowerCase('tr'), p = projects.find((x) => x.title.length > 3 && low.includes(x.title.toLocaleLowerCase('tr')));
  if (kind === 'idea') return { type: kind, id: await one(supabase.from('ideas').insert({ title: text.slice(0, 200), category: 'art' }).select('id').single()) };
  if (kind === 'journal') { const day = todayKey(), pg = await ensureJournalPage(day, formatLong(day)), { data } = await supabase.from('page_blocks').select('position').eq('page_id', pg.id).order('position', { ascending: false }).limit(1); return { type: kind, day, id: await one(supabase.from('page_blocks').insert({ page_id: pg.id, type: 'text', content: { text }, position: Math.floor(data?.[0]?.position ?? 0) + 1 }).select('id').single()) }; }
  const d = parseDateText(text), at = d?.time ? d.time.split(':').reduce((a, b) => a * 60 + Number(b), 0) : null, who = contacts.find((c) => c.name.length > 2 && low.split(/[^\p{L}]+/u).includes(c.name.split(' ')[0].toLocaleLowerCase('tr'))), day = d?.day ?? todayKey();
  return { type: kind, day, sub: [d?.time, p?.title ?? who?.name].filter(Boolean).join(', ') || undefined, id: await one(supabase.from('tasks').insert({ title: text.slice(0, 200), due_date: day, starts_at: at == null ? null : toInstant(day, at), ends_at: at == null ? null : toInstant(day, at + 60), project_id: p?.id ?? null }).select('id').single()) };
}
