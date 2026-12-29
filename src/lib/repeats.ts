// Repeats, the way a person thinks of them: "I do this every day / every Monday".
//  - what is due today is offered today, once; done stays visible as done until midnight, and can be taken back
//  - a day that is not in the rule is nothing: not due, not missed
//  - a missed daily repeat is simply today's; a missed weekly or monthly one waits once ("since Monday"), however often it was missed
//  - what comes later is only named with its next day, it cannot be ticked by accident
//  - the record counts planned times, not calendar days: "5 of the last 7 times"
// The database (complete_task) makes the next copy when one is ticked; the copies of one repeat share `recurrence_parent`.
import { addDays, dayKeyOf, daysBetween, type DayKey } from './dates';
import { matches, nextOccurrence, parseRule } from './rrule';
import { OPEN_STATUSES, type Task } from './types';

type RepeatState = 'done' | 'today' | 'waiting' | 'later';
interface RepeatTime { day: DayKey; kept: boolean; /** still open: neither kept nor missed yet */ open?: boolean }
export interface Repeat { id: string; /** the copy to open and to tick */ task: Task; /** today's finished copy */ done?: Task; state: RepeatState; since?: DayKey; next: DayKey | null; times: RepeatTime[] }
type T = Task & { planned_due?: string | null };
const planned = (t: T): DayKey | null => t.due_date ?? (t.starts_at ? dayKeyOf(t.starts_at) : null);

/** the last `n` planned times up to today, oldest first */
function lastTimes(rrule: string, anchor: DayKey, first: DayKey, dones: DayKey[], today: DayKey, n: number): RepeatTime[] {
  const r = parseRule(rrule); if (!r) return [];
  const from = daysBetween(first, today) > 800 ? addDays(today, -800) : first, has = (a: DayKey, b: DayKey) => dones.filter((d) => d >= a && d < b).sort()[0], out: RepeatTime[] = [];
  if (r.freq === 'DAILY') { for (let k = from; k <= today;) { const end = addDays(k, r.interval), d = has(k, end); out.push({ day: k, kept: !!d, ...(!d && end > today && { open: true }) }); k = addDays(d ?? k, r.interval); } }
  else {
    const days: DayKey[] = []; for (let k = from; k <= today; k = addDays(k, 1)) if (matches(r, anchor, k)) days.push(k);
    days.forEach((k, i) => { const d = has(k, days[i + 1] ?? addDays(today, 1)); out.push({ day: k, kept: !!d, ...(!d && i === days.length - 1 && { open: true }) }); });
  }
  return out.slice(-n);
}

export function repeatsOf(tasks: T[], today: DayKey, n = 14): Repeat[] {
  const by = new Map<string, T[]>();
  for (const t of tasks) if ((t.rrule || t.recurrence_parent) && !t.parent_task_id) { const k = t.recurrence_parent ?? t.id; by.set(k, [...(by.get(k) ?? []), t]); }
  const out: Repeat[] = [];
  for (const [id, all] of by) {
    const open = all.filter((t) => OPEN_STATUSES.includes(t.status)).sort((a, b) => (planned(a) ?? '9').localeCompare(planned(b) ?? '9'))[0];
    const fin = all.filter((t) => t.status === 'done' && t.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!)), done = fin.find((t) => dayKeyOf(t.completed_at!) === today);
    const task = open?.rrule ? open : !open && done?.rrule ? done : null; if (!task) continue; // the rule was taken away: it no longer repeats
    const rule = task.rrule!, due = planned(task) ?? today, dones = fin.map((t) => t.planned_due ?? dayKeyOf(t.completed_at!));
    const first = [...dones, ...all.map((t) => t.planned_due ?? planned(t)).filter((d): d is DayKey => !!d)].sort()[0] ?? due, times = lastTimes(rule, due, first, dones, today, n);
    const last = times[times.length - 1]?.day, daily = parseRule(rule)?.freq === 'DAILY';
    const state: RepeatState = done ? 'done' : due > today ? 'later' : due === today || daily || last === today ? 'today' : 'waiting';
    out.push({ id, task, done, state, since: state === 'waiting' ? last ?? due : undefined, next: open && due > today ? due : nextOccurrence(rule, daily || due > today ? today : due), times });
  }
  const o = { today: 0, waiting: 1, done: 2, later: 3 };
  return out.sort((a, b) => o[a.state] - o[b.state] || (a.next ?? '9').localeCompare(b.next ?? '9') || a.task.created_at.localeCompare(b.task.created_at));
}
/** Days on which a repeat still has to come, for the calendar: only from tomorrow on, and today's once when an older daily one is still open. */
export function comingDays(t: T, from: DayKey, to: DayKey, today: DayKey, days: (rule: string, start: DayKey, from: DayKey, to: DayKey) => DayKey[]): DayKey[] {
  const due = planned(t); if (!t.rrule || !due) return [];
  const daily = parseRule(t.rrule)?.freq === 'DAILY', late = due < today, tomorrow = addDays(today, 1);
  const next = days(t.rrule, daily && late ? today : due, from > tomorrow ? from : tomorrow, to);
  const now = late && today >= from && today <= to && (daily || matches(parseRule(t.rrule)!, due, today));
  return now ? [today, ...next] : next;
}
