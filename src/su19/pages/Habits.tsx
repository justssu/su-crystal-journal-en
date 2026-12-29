// Small repeats: what is due today on top, what comes on other days below; beside each one its last planned times as drops (logic: lib/repeats.ts).
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Plus, Sunrise } from 'lucide-react';
import { PageHead } from '../../components/Shell';
import { useEditors } from '../../components/Editors';
import { useProgress, useProjects, useTasks } from '../../lib/data';
import { dayKeyOf, daysBetween, formatRelative, formatShort, todayKey, WEEKDAYS } from '../../lib/dates';
import { repeatsOf, type Repeat } from '../../lib/repeats';
import { describeRule } from '../../lib/rrule';
import { useTickRepeat } from '../tekrar';
import { Akis, Damla } from '../parts';
import { pairOf } from '../ProjeAkis';
import { nearRenk } from '../pal';
import { renkOfTask } from '../life';

export default function Habits() {
  const today = todayKey(), tasks = useTasks(), projects = useProjects(), progress = useProgress(), { openTask } = useEditors();
  const reps = useMemo(() => repeatsOf(tasks.data ?? [], today, 10), [tasks.data, today]), now = reps.filter((r) => r.state !== 'later'), later = reps.filter((r) => r.state === 'later'), tick = useTickRepeat();
  const goals = (projects.data ?? []).filter((p) => p.target_date && ['active', 'planning'].includes(p.status) && p.target_date >= today).sort((a, b) => a.target_date!.localeCompare(b.target_date!)).slice(0, 4);
  // one honest observation, only when there is enough to see
  const seen = useMemo(() => {
    const all = (tasks.data ?? []).filter((t) => t.completed_at && daysBetween(dayKeyOf(t.completed_at), today) < 60); if (all.length < 8) return null; const w = Array(7).fill(0); all.forEach((t) => { w[(new Date(dayKeyOf(t.completed_at!) + 'T12:00:00Z').getUTCDay() + 6) % 7]++; }); const i = w.indexOf(Math.max(...w));
    return w[i] >= 3 && w[i] > all.length / 5 ? { i, n: w[i], all: all.length } : null;
  }, [tasks.data, today]);
  const row = (r: Repeat) => { const past = r.times.filter((t) => !t.open), kept = past.filter((t) => t.kept).length; return (
    <div key={r.id} className={`tekrar-s${r.state === 'done' ? ' bitti' : ''}`} data-r={renkOfTask(r.task, projects.data)}>
      {r.state === 'later' ? <span className="tekrar-g" aria-hidden><CalendarClock size={20} /></span> : <Damla on={r.state === 'done'} size={38} label={`${r.task.title}: ${r.state === 'done' ? 'done' : 'mark as done'}`} onClick={() => tick(r)} />}
      <button type="button" className="tekrar-a" onClick={() => openTask(r.task)}><b className="no-i18n">{r.task.title}</b><small><span>{describeRule(r.task.rrule)}</span>{r.state === 'waiting' ? <span>{`since ${formatShort(r.since!)}`}</span> : r.state !== 'today' && r.next && <span>{`Next: ${formatRelative(r.next)}`}</span>}</small></button>
      <span className="tekrar-z" aria-hidden>{r.times.map((t) => <i key={t.day} className={t.kept ? 'on' : t.open ? 'ac' : ''} title={formatShort(t.day)} />)}</span>
      <small className="tekrar-n">{past.length ? `${kept} of the last ${past.length}` : 'Just begun'}</small></div>); };
  return (
    <>
      <PageHead title="Small repeats" sub="Tick today’s; the next one comes by itself. A missed day never piles up."><button type="button" className="btn btn-primary" onClick={() => openTask({ due_date: today, rrule: 'FREQ=DAILY' })}><Plus size={15} />New repeat</button></PageHead>
      {!tasks.isLoading && !reps.length && <section className="glass panel tekrar"><p className="muted">Nothing repeats yet. Something five minutes long is a good start.</p></section>}
      {reps.length > 0 && <section className="glass panel tekrar"><div className="panel-head"><h2>Today</h2>{now.length > 0 && <span className="small">{`${now.filter((r) => r.state === 'done').length} of ${now.length} today`}</span>}</div>{now.length ? now.map(row) : <p className="muted">Nothing repeats today.</p>}</section>}
      {later.length > 0 && <section className="glass panel tekrar"><div className="panel-head"><h2>On other days</h2></div>{later.map(row)}</section>}
      <div className="iki">
        <section className="glass panel"><div className="panel-head"><h2>Goals</h2><Link className="more" to="/projects">All</Link></div>
          {!goals.length && <p className="muted small">Give a project a target date and it appears here.</p>}
          <div className="hedef">{goals.map((p) => { const r = nearRenk(p.color), v = (progress.data?.get(p.id)?.progress ?? 0) / 100, nx = (tasks.data ?? []).find((t) => t.project_id === p.id && ['todo', 'doing'].includes(t.status)); return <Link key={p.id} to={`/projects/${p.slug}`} data-r={r}><span className="row"><b className="no-i18n">{p.title}</b><small className="ink no-i18n">{nx?.title ?? formatShort(p.target_date!)}</small></span><Akis pal={[r, pairOf(r)]} v={Math.max(0.05, v)} t={9} amp={2} seed={p.title.length} /></Link>; })}</div></section>
        <section className="glass panel"><div className="panel-head"><h2>I noticed</h2></div>{seen ? <><p>{`Most things get done on ${WEEKDAYS[seen.i]}: ${seen.n} of ${seen.all}.`}</p><p>Keep the thing you care about most for that day.</p></> : <p>It is still early to see a pattern. In a few weeks something will show here.</p>}<div className="row" style={{ marginTop: 14 }}><Link className="btn btn-glass" to={`/day/${today}`}><Sunrise size={15} />Plan my day</Link></div></section>
      </div>
    </>
  );
}
