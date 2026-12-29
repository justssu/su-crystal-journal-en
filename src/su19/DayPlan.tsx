// The hours of the day: only what she gave an hour herself flows down the glass tube.
// The journal never guesses when a task is done or how long it takes (owner, 27 and 29 Dec 2026).
import { useMemo } from 'react';
import { useCalendarRange, useCompleteTask, useProfile, useProjects } from '../lib/data';
import { addDays, dayKeyOf, hhmm, minutesOf, todayKey, type DayKey } from '../lib/dates';
import type { CalEvent, Task } from '../lib/types';
import { useEditors } from '../components/Editors';
import { useToast } from '../components/ui';
import { Damla, Tup } from './parts';
import { renkOfTask, renkOfText } from './life';
import type { Renk } from './pal';

type Row = { id: string; at: number; end: number; title: string; r: Renk; task?: Task; event?: CalEvent; done?: boolean };
export function DayPlan({ day }: { day: DayKey }) {
  const data = useCalendarRange(day, day), projects = useProjects(), { openTask, openEvent } = useEditors(), complete = useCompleteTask(), toast = useToast();
  const { rows, cur, flow } = useMemo(() => {
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), isToday = day === todayKey();
    const rows: Row[] = [
      ...(data.data?.tasks ?? []).filter((t) => t.starts_at && t.status !== 'cancelled').map((t) => { const at = minutesOf(t.starts_at!), end = t.ends_at ? minutesOf(t.ends_at) : at + 60; return { id: t.id, at, end: end > at ? end : 1440, title: t.title, r: renkOfTask(t, projects.data), task: t, done: t.status === 'done' }; }),
      ...(data.data?.events ?? []).filter((e) => !e.all_day && dayKeyOf(e.starts_at) === day).map((e) => { const at = minutesOf(e.starts_at), end = e.ends_at ? minutesOf(e.ends_at) : at + 60; return { id: e.id, at, end: end > at ? end : 1440, title: e.title, r: renkOfText(e.title) ?? ('insan' as Renk), event: e }; }),
    ].sort((a, b) => a.at - b.at);
    const cur = isToday ? rows.findIndex((r) => r.at <= nowM && r.end > nowM) : -1, past = isToday ? rows.filter((r) => r.end <= nowM).length : day < todayKey() ? rows.length : 0;
    return { rows, cur, flow: rows.length ? Math.min(1, (past + (cur >= 0 ? (nowM - rows[cur].at) / Math.max(1, rows[cur].end - rows[cur].at) : 0)) / rows.length) : 0 };
  }, [data.data, projects.data, day]);
  const ac = (r: Row) => (r.task ? openTask(r.task) : openEvent(r.event!));
  return (
    <section className="glass panel dayplan">
      <div className="panel-head"><h2>Hourly plan</h2></div>
      {!rows.length ? <p className="muted">What you give an hour stands here.</p> : (
        <div className="saat genis">
          <Tup v={flow} r="atolye" className="dik" style={{ gridRow: `1 / span ${rows.length}` }} />
          {rows.map((r, i) => [<span key={`t${r.id}`} className={`sa-t${i === cur ? ' now' : ''}`}>{hhmm(r.at)}</span>,
            <div key={r.id} className={`sa-r${r.done ? ' done' : ''}${i === cur ? ' live' : ''}`} data-g="row" data-r={r.r} role="button" tabIndex={0} onClick={() => ac(r)} onKeyDown={(e) => e.key === 'Enter' && ac(r)}>
              <span className="sa-m"><b>{r.title}</b>{(r.done || i === cur || r.event) && <small>{r.done ? 'done' : r.event ? <>until {hhmm(r.end % 1440)}</> : 'now'}</small>}</span>
              {r.task && <Damla on={!!r.done} label="Complete" size={30} onClick={() => { void complete.mutateAsync({ id: r.task!.id, done: !r.done }).catch((x) => toast.fail(x)); }} />}
            </div>])}
        </div>
      )}
    </section>
  );
}

/** the sentence she left herself last night */
export function LastNight({ day }: { day: DayKey }) {
  const e = useProfile().data?.ui_prefs?.evening; if (!e || e.day !== addDays(day, -1)) return null;
  return <section className="glass panel"><div className="panel-head"><h2>From last night</h2></div><p className="el-yazi no-i18n">“{e.text}”</p></section>;
}
