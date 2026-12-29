// The owner's life in colours: which life area a task belongs to, and what a day or month looks like as paint.
import type { Project, Task } from '../lib/types';
import { dayKeyOf } from '../lib/dates';
import { nearRenk, renkOf, type Renk } from './pal';
import type { PicKind } from './signs';

const RULES: [RegExp, Renk][] = [
  [/health|sağlık|saglik|spor|sport|gym|body|beden|yoga|walk|yürü|vitamin|doctor|doktor|ilaç/i, 'beden'],
  [/family|friend|people|aile|arkadaş|insan|call|ara\b|social|sosyal|anne|baba|gallery meeting/i, 'insan'],
  [/home|house|ev\b|bill|fatura|shopping|alışveriş|clean|temizlik|personal|kişisel/i, 'ev'],
  [/learn|study|course|ders|kurs|öğren|read|okuma|kitap|language|dil/i, 'ogren'],
  [/art|sanat|studio|atölye|paint|resim|sergi|exhibition|nft|collection|koleksiyon|design|tasarım/i, 'atolye'],
  [/work|business|iş\b|finance|para|admin|application|başvuru|meeting|toplantı/i, 'is'],
];
export function renkOfText(s: string | null | undefined): Renk | null { if (!s) return null; return RULES.find(([re]) => re.test(s))?.[1] ?? null; }
export function renkOfTask(t: Pick<Task, 'category' | 'title' | 'project_id'>, projects?: Project[]): Renk {
  return renkOfText(t.category) ?? renkOfText(t.title) ?? (t.project_id ? nearRenk(projects?.find((p) => p.id === t.project_id)?.color) : null) ?? renkOf(t.category ?? t.title);
}
const ORDER: Renk[] = ['atolye', 'is', 'beden', 'insan', 'ev', 'ogren'];
/** lived days and colour mix of a month ('2026-12') from finished tasks */
export function monthPaint(ym: string, tasks: Task[], projects?: Project[]) {
  const days = new Set<string>(), mix = [1, 0.6, 0.6, 0.6, 0.6, 0.8];
  for (const t of tasks) { if (!t.completed_at) continue; const k = dayKeyOf(t.completed_at); if (!k.startsWith(ym)) continue; days.add(k); mix[ORDER.indexOf(renkOfTask(t, projects))] += 1; }
  return { days: days.size, mix, done: tasks.filter((t) => t.completed_at && dayKeyOf(t.completed_at).startsWith(ym)).length };
}
const KIND: PicKind[] = ['kus', 'yagmur', 'agac', 'cicek', 'gul', 'dalga', 'sarmal', 'dag', 'agac', 'yagmur', 'kus', 'gul'];
export const monthKind = (ym: string) => KIND[(Number(ym.slice(5, 7)) - 1 + 12) % 12];
export const monthSeed = (ym: string) => Number(ym.slice(0, 4)) % 50 + Number(ym.slice(5, 7)) * 3;
/** the short lists outside the journal (Mac tool, phone widget, lock screen) and "All tasks": what was written last stands at the top (owner, 27 Dec 2026) */
export const enYeni = (a: Pick<Task, 'created_at'>, b: Pick<Task, 'created_at'>) => Date.parse(b.created_at) - Date.parse(a.created_at);
/** a ticked task stays there, crossed out in its place, for 24 hours */
export const yeniBitti = (t: Pick<Task, 'status' | 'completed_at'>, an = Date.now()) => t.status === 'done' && !!t.completed_at && an - Date.parse(t.completed_at) < 864e5;
