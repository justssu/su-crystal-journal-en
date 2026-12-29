import { Zaman } from '../components/Zaman';
import { KayanListe } from '../components/KayanListe';
import { GorselDugme, Gorseller } from '../components/Ekler';
import { useTaslak } from '../lib/yazi';
import { SesDugme, yeniFikir } from '../su19/ses/SesKaydi';
import { Sesler, YerelCalar } from '../su19/ses/SesCalar';
import { kendiSesi, useBekleyen, useSesliler } from '../su19/ses/depo';
import { canTalk, useKonus } from '../su19/konus';
import React, { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Mail, MailCheck, CalendarPlus, ChevronLeft, ChevronRight, ListPlus, Plus, Sparkles, Trash2, UserRound, Mic, Brush, BookHeart, FolderHeart, Share2, Shuffle } from 'lucide-react';
import { useWeather } from '../components/Shell';
import { useEditors } from '../components/Editors';
import { EserResmi, eserLink, useEser } from '../su19/Eser';
import { Pencere } from '../su19/SanatPencere';
import { pairOf, ProjeResmi } from '../su19/ProjeAkis';
import { GalleryBox, HabitBox, MonthTablo, MoodBox, NowBox } from '../su19/HomeBoxes';
import { MemoryBox } from '../su19/Anilar';
import { Akis, Paint, Tup } from '../su19/parts';
import { nearRenk, renkOf, type Renk } from '../su19/pal';
import { renkOfTask } from '../su19/life';
import { Empty, useToast } from '../components/ui';
import { ensureJournalDay, useCalendarRange, useCompleteTask, useHolidays, useIdeas, useJournal, useOverdue, useProfile, useProgress, useProjects, useSaveTask, useTasks, usePostsRange, saveQuickIdea } from '../lib/data';
import { addDays, addMonths, toInstant, dayKeyOf, formatLong, formatRelative, hhmm, minutesOf, startOfWeek, startOfMonth, todayKey, formatShort, MONTHS, parseKey, weekHead, WEEKDAYS_SHORT, weekdayOf } from '../lib/dates';
import { supabase } from '../lib/supabase';
import { flag } from '../lib/countries';
import { REMINDER_OPTIONS, RRULE_LABEL, OPP_DATE_LABEL, PLATFORM_LABEL, POST_STATUS_LABEL, type Platform, type Task, EVENT_KIND_LABEL, PRIORITY_ORDER } from '../lib/types';
import { shareOriginal, useCollectionArt } from '../lib/nft';
import { bostonTime, useHomePrefs, usePrefsWriter } from '../lib/ui';
import { useTamSatir } from '../lib/tamSatir';


function useMinute() {
  const [n, setN] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setN(new Date()), 30_000); return () => clearInterval(t); }, []);
  return n;
}
function greeting(min: number) {
  if (min < 5 * 60) return 'Good night';
  if (min < 12 * 60) return 'Good morning';
  if (min < 18 * 60) return 'Good afternoon';
  return 'Good evening';
}

interface Item { id: string; at: number; end: number; title: string; sub: string; task?: Task; event?: import('../lib/types').CalEvent; done: boolean }

import { QuickNote } from '../components/QuickNote';
import { AnalyticsConsent } from '../components/Privacy';
import { EditableItem, Sortable, useEditMode, useLayout, type Size } from '../lib/layout';
import { AddCardDialog, CustomCardView, PresetBar, cardIcon, cardLabel } from './HomeCards';

const HOME_CARDS: [string, string, Size][] = [
  // the design's order; the boxes after "art" wait hidden and can be shown in edit mode
  ['now', 'What should I do now?', 'm'], ['plan', 'Today', 'm'], ['todo', 'To-dos', 'm'], ['ideas', 'On My Mind', 'm'], ['projects', 'My Projects', 'm'], ['gallery', 'My gallery', 'm'], ['memories', 'On This Day', 'l'],
  ['upcoming', 'Upcoming', 'm'], ['mood', 'How are you today?', 'm'], ['habits', 'Repeats', 'm'], ['art', 'Artwork of the Day', 'm'],
  ['routines', 'Reminders', 'm'], ['note', 'Quick Note', 'm'], ['week', 'This Week', 'l'], ['month', 'Month', 'm'], ['tablo', 'Month painting', 'm'], ['social', 'Social Media', 'm'],
];
const LATER = ['routines', 'note', 'week', 'month', 'tablo', 'social'];

export default function Home() {
  const today = todayKey();
  const now = useMinute();
  const nowMin = minutesOf(now);
  const { openTask, openEvent } = useEditors();
  const go = useNavigate();
  const complete = useCompleteTask();
  const toast = useToast();
  const profile = useProfile();
  const weather = useWeather();
  const hp = useHomePrefs();
  // This Week: 2 days back, today, 4 days ahead (7 days around today)
  const wk = startOfWeek(today);
  const week = useCalendarRange(wk, addDays(wk, 6));
  const upcoming = useCalendarRange(addDays(today, 1), addDays(today, 30));
  const hol = useHolidays(wk, addDays(today, 30));
  const overdue = useOverdue();
  const projects = useProjects();
  const progress = useProgress();

  const todayData = {
    tasks: (week.data?.tasks ?? []).filter((t) => t.status !== 'cancelled' && (t.starts_at ? dayKeyOf(t.starts_at) === today : t.due_date === today)),
    events: (week.data?.events ?? []).filter((e) => dayKeyOf(e.starts_at) <= today && dayKeyOf(e.ends_at) >= today),
  };
  const tasks = todayData.tasks;
  const timed: Item[] = [
    ...tasks.filter((t) => t.starts_at).map((t) => ({ id: t.id, at: minutesOf(t.starts_at!), end: t.ends_at ? minutesOf(t.ends_at) : minutesOf(t.starts_at!) + 30, title: t.title, sub: 'Task', task: t, done: t.status === 'done' })),
    ...todayData.events.filter((e) => !e.all_day).map((e) => ({ id: e.id, at: dayKeyOf(e.starts_at) < today ? 0 : minutesOf(e.starts_at), end: dayKeyOf(e.ends_at) > today ? 24 * 60 : minutesOf(e.ends_at), title: e.title, sub: EVENT_KIND_LABEL[e.kind], event: e, done: false })),
  ].sort((a, b) => a.at - b.at);
  const allDay = todayData.events.filter((e) => e.all_day);
  const untimed = tasks.filter((t) => !t.starts_at).sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  const current = timed.find((i) => !i.done && i.at <= nowMin && i.end > nowMin);
  const overdueN = overdue.data?.length ?? 0;
  // how far the day has flowed down the list
  const rowsN = timed.length + allDay.length, passed = allDay.length + timed.filter((i) => i.end <= nowMin).length + (current ? Math.min(1, Math.max(0, (nowMin - current.at) / Math.max(1, current.end - current.at))) : 0);
  const flow = rowsN ? Math.min(1, passed / rowsN) : 0;
  const upcomingEvents = (upcoming.data?.events ?? []).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 5);
  const upcomingHol = hol.list.filter((h) => h.kind === 'public' && h.day > today).slice(0, 3);
  const deadlines = (projects.data ?? []).filter((p) => p.target_date && p.target_date >= today && p.status !== 'completed').sort((a, b) => a.target_date!.localeCompare(b.target_date!)).slice(0, 3);
  const active = (projects.data ?? []).filter((p) => p.status === 'active' || p.status === 'planning').slice(0, 4);
  const { art } = useCollectionArt();
  const coverOf = (p: import('../lib/types').Project) => art(p)?.cover ?? null;
  const w = weather.data;

  async function tick(t: Task) {
    try { await complete.mutateAsync({ id: t.id, done: t.status !== 'done' }); if (t.status !== 'done') toast.ok('Done ✓'); } catch (x) { toast.fail(x); }
  }

  const edit = useEditMode();
  useTamSatir();
  const [adding, setAdding] = useState(false);
  const custom = hp.ui.layout?.home19?.custom ?? hp.ui.layout?.home?.custom ?? [];
  const lay = useLayout('home19', [
    ...HOME_CARDS.map(([id, label, size]) => ({ id, label: hp.ui.titles?.[id]?.trim() || label, size, icon: Sparkles })),
    ...custom.map((c) => ({ id: c.id, label: cardLabel(c), size: 'm' as const, icon: cardIcon(c) })),
  ], { fallbackHidden: LATER });
  const cards: Record<string, React.ReactNode> = {
    now: <NowBox title={lay.nameOf('now', hp.title('now', 'What should I do now?'))} />,
    gallery: <GalleryBox title={lay.nameOf('gallery', 'My gallery')} />,
    mood: <MoodBox title={lay.nameOf('mood', 'How are you today?')} />,
    habits: <HabitBox title={lay.nameOf('habits', 'Repeats')} />,
    memories: <MemoryBox title={lay.nameOf('memories', 'On This Day')} />,
    tablo: <MonthTablo />,
    note: <QuickNote />,
    plan: (
        <section className="glass panel plan-box">
          <div className="panel-head"><h2>{lay.nameOf('plan', 'Today')}</h2><button type="button" className="btn icon-btn btn-sm" aria-label="Add an event" title="Add an event" onClick={() => openEvent({})}><CalendarPlus size={15} /></button></div>
          {timed.length + untimed.length + allDay.length === 0 ? <Empty title="A calm day">Nothing is planned for today.</Empty> : (
            <KayanListe className="saat">
              {timed.length + allDay.length > 0 && <Tup v={flow} r="atolye" className="dik" style={{ gridRow: `1 / span ${timed.length + allDay.length}` }} />}
              {allDay.map((e) => <Fragment key={e.id}><span className="sa-t">All day</span><button type="button" className="sa-r" data-g="row" data-r="insan" onClick={() => openEvent(e)}><b>{e.title}</b><small>{EVENT_KIND_LABEL[e.kind]}</small></button></Fragment>)}
              {timed.map((i) => (
                <Fragment key={i.id}><span className={`sa-t${i === current ? ' now' : ''}`}>{hhmm(i.at)}</span>
                  <div className={`sa-r${i.done ? ' done' : ''}${i === current ? ' live' : ''}`} data-g="row" data-r={i.task ? renkOfTask(i.task, projects.data) : 'insan'} role="button" tabIndex={0} onClick={() => i.task ? openTask(i.task) : openEvent(i.event!)} onKeyDown={(e) => e.key === 'Enter' && (i.task ? openTask(i.task) : openEvent(i.event!))}>
                    <b>{i.title}</b>{i === current ? <small className="ink">until {hhmm(i.end % (24 * 60))}</small> : i.done ? <small>done</small> : null}
                    {i.task && <button type="button" className={`check${i.done ? ' on' : ''}`} aria-pressed={i.done} aria-label={i.done ? 'Undo' : 'Complete'} onClick={(e) => { e.stopPropagation(); tick(i.task!); }} />}
                  </div></Fragment>
              ))}
              {untimed.map((t) => (
                <div key={t.id} className={`sa-r wide${t.status === 'done' ? ' done' : ''}`} data-g="row" data-r={renkOfTask(t, projects.data)} role="button" tabIndex={0} onClick={() => openTask(t)} onKeyDown={(e) => e.key === 'Enter' && openTask(t)}>
                  <b>{t.title}</b><button type="button" className={`check${t.status === 'done' ? ' on' : ''}`} aria-pressed={t.status === 'done'} aria-label={t.status === 'done' ? 'Undo' : 'Complete'} onClick={(e) => { e.stopPropagation(); tick(t); }} />
                </div>
              ))}
            </KayanListe>
          )}
          <PlanAdd today={today} />
          {overdueN > 0 && <Link className="more wait" to="/tasks">{overdueN} older tasks are waiting →</Link>}
        </section>
    ),
    month: <MiniMonth />,
    routines: <Routines />,
    todo: <TodoList />,
    art: <ArtOfTheDay />,
    ideas: <IdeasCard />,
    week: (
        <section className="glass panel">
          <div className="panel-head"><h2>{hp.title('week', 'This Week')}</h2><Link className="small" to="/calendar/week">Calendar →</Link></div>
          <WeekStrip wk={wk} today={today} data={week.data} hol={hol.byDay} />
        </section>
    ),
    upcoming: (
        <section className="glass panel">
          <div className="panel-head"><h2>{hp.title('upcoming', 'Upcoming')}</h2><Link className="more" to="/calendar/agenda">Agenda</Link></div>
          <KayanListe className="agenda-mini">
            {[
              ...upcomingEvents.map((e) => ({ id: e.id, day: dayKeyOf(e.starts_at), title: e.title, sub: e.all_day ? '' : hhmm(minutesOf(e.starts_at)), run: () => openEvent(e), r: 'insan' as Renk })),
              ...deadlines.map((p) => ({ id: p.id, day: p.target_date!, title: p.title, sub: 'project goal', run: () => go(`/projects/${p.slug}`), r: nearRenk(p.color) })),
              ...(upcoming.data?.oppDates ?? []).filter((d) => d.opportunities && ['deadline', 'opening', 'delivery'].includes(d.kind)).slice(0, 3).map((d) => ({ id: d.id, day: d.day, title: d.opportunities!.title, sub: OPP_DATE_LABEL[d.kind], run: () => go(`/opportunities/${d.opportunity_id}`), r: 'is' as Renk })),
              ...upcomingHol.map((h) => ({ id: h.id, day: h.day, title: h.local_name, sub: '', run: () => go(`/day/${h.day}`), r: 'ogren' as Renk })),
            ].sort((a, b) => a.day.localeCompare(b.day)).slice(0, 8).map((x) => <button type="button" key={x.id} className="it" data-r={x.r} onClick={x.run}><span className="up-d ink">{formatRelative(x.day)}</span><b>{x.title}</b>{x.sub && <small>{x.sub}</small>}</button>)}
            {!upcomingEvents.length && !deadlines.length && !upcomingHol.length && <p className="small muted">Nothing in the next 30 days.</p>}
          </KayanListe>
        </section>
    ),
    social: <section className="glass panel"><SocialSummary /></section>,
    projects: (
        <section className="glass panel">
          <div className="panel-head"><h2>{hp.title('projects', 'My Projects')}</h2><Link className="more" to="/projects">All</Link></div>
          {active.length === 0 ? <Empty title="No projects yet"><Link to="/projects">Add your first project</Link>; progress is calculated automatically.</Empty> : (
            <div className="proj-row">
              {active.slice(0, 3).map((p) => {
                const pr = progress.data?.get(p.id), img = coverOf(p), r = nearRenk(p.color);
                return (
                  <Link key={p.id} to={`/projects/${p.slug}`} className="proj-m" data-r={r}>
                    {img ? <span className="cerceve" data-g="frame"><img src={img} alt="" loading="lazy" /></span> : <span className="cerceve"><ProjeResmi id={p.id} /></span>}
                    <span className="proj-n"><b>{p.title}</b><small className="ink">{pr?.total_tasks ? `${pr.done_tasks} / ${pr.total_tasks}` : `${pr?.progress ?? 0}%`}</small></span>
                    {(pr?.progress ?? 0) === 0 ? <i className="proj-bos" /> : <Akis pal={[r, r, pairOf(r)]} v={(pr?.progress ?? 0) / 100} t={5} amp={1.5} glass={false} label={`${p.title}: ${pr?.progress ?? 0}%`} />}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
    ),
  };
  return (
    <>
      <PresetBar editing={edit.on} />
      <header className="home-head">
        <div className="home-date">
          <h1><Link to={`/day/${today}`}>{(() => { const [, wd, md] = formatLong(today).match(/^(\S+?),? (.*?),? \d{4}$/) ?? [, '', formatLong(today)]; return <><span className="h-md">{md}</span>{wd && <><span className="h-c">, </span><span className="h-wd">{wd}</span></>}</>; })()}</Link></h1>
          <p className="home-sub">{w ? <><w.Icon size={17} strokeWidth={1.8} /><span>{`${w.temp}°, ${w.label.toLowerCase()}. ${w.tip}.`}</span></> : <span>{greeting(nowMin)}{profile.data?.display_name ? ` ${profile.data.display_name}` : ''}</span>}{hp.boston && <span className="boston" title="US Eastern time">US {bostonTime(now)}</span>}</p>
          <DailyGoal />
        </div>
        <ArtWindow />
        <WeekDays today={today} data={week.data} />
      </header>

      <Welcome />
      <AnalyticsConsent />
      <Sortable ids={lay.items.map((i) => i.id)} onMove={lay.move} disabled={!edit.on}>
        <div className="ev-grid">
          {lay.items.map((it) => {
            const c = custom.find((x) => x.id === it.id);
            return (
              <EditableItem key={it.id} item={it} lay={lay} className={`ev-k ev-${it.id} ev-s-${it.size}`}
                extra={c && <button type="button" className="ed-btn" aria-label={`Remove ${it.name}`} title="Remove card" onClick={() => lay.set((l) => ({ ...l, custom: (l.custom ?? custom).filter((x) => x.id !== c.id), order: (l.order ?? []).filter((x) => x !== c.id) }))}><Trash2 size={14} /></button>}>
                {c ? (
                  <section className="glass panel">
                    <div className="panel-head"><h2>{it.name}</h2></div>
                    <CustomCardView c={c} lay={lay} />
                  </section>
                ) : cards[it.id]}
              </EditableItem>
            );
          })}
          {edit.on && <button type="button" className="hg-add glass panel" onClick={() => setAdding(true)}><Plus size={20} /><span>Add card</span></button>}
        </div>
      </Sortable>
      {adding && <AddCardDialog onClose={() => setAdding(false)} onAdd={(c, title) => lay.set((l) => ({ ...l, custom: [...(l.custom ?? custom), c], names: { ...(l.names ?? {}), [c.id]: title } }))} />}
    </>
  );
}

/** "Created Nov 28 · 14:02 · Edited Nov 28 · 15:10" (edited only when it really changed later). */
function Stamp({ created, updated }: { created: string; updated?: string | null }) {
  const at = (iso: string) => `${formatShort(dayKeyOf(iso))} · ${hhmm(minutesOf(iso))}`;
  const edited = updated && new Date(updated).getTime() - new Date(created).getTime() > 60_000;
  return (
    <span className="stamp small muted">
      <time dateTime={created}>Created {at(created)}</time>
      {edited && <time dateTime={updated!}> · Edited {at(updated!)}</time>}
    </span>
  );
}

/** the week at a glance: a stroke of paint for each lived day, dots for what is planned */
function WeekDays({ today, data }: { today: string; data?: import('../lib/data').CalData }) {
  const wk = startOfWeek(today), projects = useProjects();
  return (
    <nav className="glass panel hafta" aria-label="This week">
      {Array.from({ length: 7 }, (_, i) => {
        const k = addDays(wk, i), ts = (data?.tasks ?? []).filter((t) => t.status !== 'cancelled' && (t.starts_at ? dayKeyOf(t.starts_at) === k : t.due_date === k)), ev = (data?.events ?? []).filter((e) => dayKeyOf(e.starts_at) <= k && dayKeyOf(e.ends_at) >= k), dn = ts.filter((t) => t.status === 'done');
        const inks: Renk[] = [...ts.filter((t) => t.status !== 'done').map((t) => renkOfTask(t, projects.data)), ...ev.map(() => 'insan' as Renk)];
        return <Link key={k} to={`/day/${k}`} className={`hf${k === today ? ' on' : ''}`} aria-current={k === today ? 'date' : undefined}><small>{WEEKDAYS_SHORT[weekdayOf(k)]}</small><b data-g={k === today ? 'dial' : undefined}>{Number(k.slice(8))}</b>
          <i className="hf-m">{dn.length > 0 && k <= today ? <Paint strokes={weekStroke(renkOfTask(dn[0], projects.data))} w={34} h={14} style={{ width: 34, height: 14 }} /> : [...new Set(inks)].slice(0, 3).map((r) => <s key={r} className={`nk n-${r}`} />)}</i></Link>;
      })}
    </nav>
  );
}
const wkS = new Map<Renk, import('../su19/signs').Stroke[]>();
const weekStroke = (r: Renk) => { let s = wkS.get(r); if (!s) { s = [{ p: [[3, 6, 3.4], [12, 4.5, 4.6], [21, 9, 4.6], [31, 7, 3.4]], pal: [r], sabit: true, seed: 5, tail: 2, head: 1, blur: 3, sm: 6 }]; wkS.set(r, s); } return s; };

function TodoList() {
  const hp = useHomePrefs();
  const all = useTasks();
  const save = useSaveTask();
  const complete = useCompleteTask();
  const { openTask } = useEditors();
  const toast = useToast();
  const [t, setT] = useState('');
  const today = todayKey();
  const list = (all.data ?? []).filter((x) => ((!x.due_date && !x.starts_at) || dayKeyOf(x.created_at) === today) && !x.parent_task_id && x.status !== 'cancelled'); // undated ones, and all that was written today
  // newest change on top: adding or editing a to-do moves it up; completed ones stay below, struck through
  const byEdit = (a: Task, b: Task) => (b.updated_at ?? b.created_at).localeCompare(a.updated_at ?? a.created_at);
  const open = list.filter((x) => x.status !== 'done').sort(byEdit);
  const doneL = list.filter((x) => x.status === 'done').sort((a, b) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at));
  async function add() {
    const v = t.trim(); if (!v) return;
    try { await save.mutateAsync({ title: v.slice(0, 200), priority: 'medium', status: 'todo' }); setT(''); } catch (x) { toast.fail(x); }
  }
  if (!hp.visible('todo')) return null;
  return (
    <section className="glass panel">
      <div className="panel-head"><h2 data-ico="check">{hp.title('todo', 'To-dos')}</h2><Link className="more" to="/tasks">{`${open.length} left, ${doneL.length} done`}</Link></div>
      {list.length === 0 ? <p className="small muted">The list is empty. Write undated items here and tick them off as you go.</p> : (
        <KayanListe className="todo">
          {[...open, ...doneL].map((x) => (
            <div key={x.id} className={`todo-row${x.status === 'done' ? ' done' : ''}`} data-g="row" data-r={renkOfTask(x)}>
              <button type="button" className={`check${x.status === 'done' ? ' on' : ''}`} aria-label="Mark" onClick={async () => { try { await complete.mutateAsync({ id: x.id, done: x.status !== 'done' }); } catch (e) { toast.fail(e); } }} />
              <button type="button" className="todo-t" onClick={() => openTask(x)}>
                <span className="todo-main">{x.title}</span>
                <Stamp created={x.created_at} updated={x.updated_at} />
              </button>
            </div>
          ))}
        </KayanListe>
      )}
      <form className="plan-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <span className="check ghost" aria-hidden="true"><Plus size={15} strokeWidth={2.4} /></span>
        <input id="todo-add" className="input" value={t} onChange={(e) => setT(e.target.value)} placeholder="New to-do…" />
        {t.trim() ? <button type="submit" className="btn btn-primary icon-btn btn-sm" aria-label="Add"><Check size={16} /></button> : null}
      </form>
    </section>
  );
}

/** Today’s Plan: yapılacaklar listesi gibi hızlı ekleme (bugüne görev). */
function PlanAdd({ today }: { today: string }) {
  const save = useSaveTask();
  const toast = useToast();
  const [t, setT] = useState('');
  async function add() {
    const v = t.trim(); if (!v) return;
    try { await save.mutateAsync({ title: v.slice(0, 200), priority: 'medium', status: 'todo', due_date: today }); setT(''); } catch (x) { toast.fail(x); }
  }
  return (
    <form className="plan-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <span className="check ghost" aria-hidden="true"><Plus size={13} strokeWidth={2.6} /></span>
      <input className="input" value={t} onChange={(e) => setT(e.target.value)} placeholder="Add…" aria-label="Add a to-do for today" />
      <button type="submit" className="btn btn-primary btn-sm icon-only" aria-label="Add" disabled={!t.trim() || save.isPending}><Check size={15} /></button>
    </form>
  );
}

function IdeasCard() {
  const sesli = useSesliler('idea'), bekle = useBekleyen((h) => h.k === 'fikir' && !h.project_id);
  const hp = useHomePrefs();
  const qc = useQueryClient();
  const toast = useToast();
  const ideas = useIdeas();
  const [t, setT] = useTaslak('fikir');
  const konus = useKonus((x) => setT((o) => (o.trim() ? `${o.trim()} ${x}` : x)));
  // the last written or edited idea comes first
  const recent = (ideas.data ?? []).filter((i) => i.status !== 'archived').sort((a, b) => (b.updated_at ?? b.created_at).localeCompare(a.updated_at ?? a.created_at)).slice(0, 5);
  async function save() {
    if (!t.trim()) return;
    try { await saveQuickIdea(t); } catch (x) { return toast.fail(x); }
    setT(''); qc.invalidateQueries({ queryKey: ['ideas'] }); toast.ok('Idea saved ✦');
  }
  if (!hp.visible('ideas')) return null;
  return (
    <section className="glass panel">
      <div className="panel-head"><h2>{hp.title('ideas', 'On My Mind')}</h2><Link className="more" to="/ideas">All</Link></div>
      <div className="akil" data-g="field">
        <textarea id="qi" value={t} rows={2} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); }} placeholder="Write whatever is on your mind" />
        {t.trim() ? <button type="button" className="btn btn-primary icon-btn" aria-label="Save idea" title="Save idea (⌘ Enter)" onClick={save}><Check size={18} /></button> : <>
          {canTalk && <button type="button" {...konus.bind} className={`btn icon-btn krom mik-b${konus.on ? ' on' : ''}`} aria-pressed={konus.on} aria-label="Say it" title="Say it"><Mic size={18} /></button>}
          <SesDugme hedef={() => yeniFikir()} />
          <GorselDugme yazi={false} className="btn krom" boy={18} onPick={async (l) => { await saveQuickIdea('', l); void qc.invalidateQueries({ queryKey: ['ideas'] }); toast.ok('Idea saved ✦'); }} />
          <Link to="/journal?draw=1" className="btn icon-btn krom" aria-label="Draw it" title="Draw it"><Brush size={18} /></Link></>}
      </div>
      {recent.length === 0 && !bekle.length ? <p className="small muted">No ideas yet.</p> : (
        <KayanListe className="idea-list">
          {bekle.filter((s) => !recent.some((i) => s.hedef?.k === 'fikir' && s.hedef.id === i.id)).map((s) => <YerelCalar key={s.id} s={s} />)}
          {recent.map((i) => (
            <Fragment key={i.id}>{!(sesli.has(i.id) && kendiSesi(i) && !i.body) && <Link to="/ideas" className="idea-it" data-r={renkOf(i.id)}>
              <b>{i.title}</b>
              {i.body?.trim() && <span className="idea-snip">{((b) => b.length > 160 ? b.slice(0, 160).replace(/\s+\S*$/, '') + '…' : b)(i.body.trim().replace(/\s+/g, ' '))}</span>}
              <small className="ink"><Zaman at={i.created_at} /></small>
            </Link>}<Gorseller type="idea" id={i.id} /><Sesler type="idea" id={i.id} /></Fragment>
          ))}
        </KayanListe>
      )}
    </section>
  );
}

function DailyGoal() {
  const today = todayKey();
  const j = useJournal(today);
  const qc = useQueryClient();
  const toast = useToast();
  const [v, setV] = useState('');
  useEffect(() => { setV(j.data?.day?.goal ?? ''); }, [j.data?.day?.goal]);
  async function save() {
    if ((j.data?.day?.goal ?? '') === v) return;
    try {
      const jd = await ensureJournalDay(today);
      const { error } = await supabase.from('journal_days').update({ goal: v || null }).eq('id', jd.id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ['journal'] }); toast.ok('Daily goal saved');
    } catch (x) { toast.fail(x); }
  }
  return <input id="home-goal" className="goal" aria-label="Daily goal" value={v} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} placeholder="Daily goal…" />;
}

function SocialSummary() {
  const hp = useHomePrefs();
  const today = todayKey();
  const week = usePostsRange(today, addDays(today, 6));
  const posts = week.data ?? [];
  const todays = posts.filter((p) => dayKeyOf(p.scheduled_at!) === today);
  const count = (pl: Platform) => posts.filter((p) => p.status !== 'published' && p.post_targets?.some((t) => t.platform === pl)).length;
  const failed = posts.filter((p) => p.status === 'failed').length;
  return (
    <>
      <div className="panel-head"><h2>{hp.title('social', 'Social Media')}</h2><Link className="small" to="/social">All →</Link></div>
      <div className="stat-row">{(['instagram', 'x', 'youtube', 'website'] as Platform[]).map((pl) => <div key={pl} className="stat" style={{ minWidth: 70 }}><b>{count(pl)}</b><span>{PLATFORM_LABEL[pl]}</span></div>)}</div>
      <p className="small muted" style={{ margin: '8px 0' }}>Next 7 days scheduled · {posts.filter((p) => p.status === 'published').length} published{failed ? ` · ${failed} failed` : ''}</p>
      {todays.length > 0 && <div className="agenda-mini">{todays.map((p) => <div key={p.id} className="it"><span className="mono">{hhmm(minutesOf(p.scheduled_at!))}</span><span><b style={{ fontWeight: 600 }}>{p.title}</b> <span className="small muted">· {POST_STATUS_LABEL[p.status]}</span></span></div>)}</div>}
    </>
  );
}


/** a real window beside the date, her own artworks changing behind the glass */
function ArtWindow() {
  const { n, next } = useEser(14); if (!n) return null;
  return <Link to={eserLink(n)} className="home-pen" aria-label={n.name}><Pencere src={n.full ?? n.thumb} next={next?.full ?? next?.thumb} seed={3} /><span className="pen-ad no-i18n" key={n.name}>{n.name}</span></Link>;
}
function ArtOfTheDay() {
  const hp = useHomePrefs(), toast = useToast(), { n, next, col, another } = useEser(30);
  if (!n) return null;
  return (
    <section className="glass panel eser-k">
      <div className="panel-head"><h2>{hp.title('art', 'Artwork of the Day')}</h2><span className="eser-d"><button type="button" className="btn btn-glass icon-btn" aria-label="Another" onClick={another}><Shuffle size={15} /></button><button type="button" className="btn btn-glass icon-btn" aria-label="Tweet / share" onClick={async () => { try { await shareOriginal(n); } catch (x) { if ((x as Error).name !== 'AbortError') toast.fail(x); } }}><Share2 size={15} /></button></span></div>
      <Link to={eserLink(n)} className="cerceve eser-c" data-g="frame" aria-label={n.name}><EserResmi src={(n.full ?? n.thumb)!} alt={n.name} ahead={next?.full ?? next?.thumb} /></Link>
      <div className="eser-a"><span className="eser-ad" key={n.name}><b className="no-i18n">{n.name}</b><small className="no-i18n">{col}</small></span></div>
    </section>
  );
}

/** Recurring düzenler (ör. D vitamini): son yapılan, sıradaki tarih, kalan gün; tek tıkla tamamla. */
function Routines() {
  const hp = useHomePrefs();
  const all = useTasks();
  const complete = useCompleteTask();
  const toast = useToast();
  const today = todayKey();
  const rows = (all.data ?? []).filter((t) => (t.status === 'todo' || t.status === 'doing') && t.due_date).map((t) => {
    const root = t.recurrence_parent ?? t.id;
    const last = t.rrule ? (all.data ?? []).filter((x) => x.status === 'done' && x.completed_at && ((x.recurrence_parent ?? x.id) === root)).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!))[0] : undefined;
    const days = Math.round((Date.parse(t.due_date! + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86_400_000);
    const every = t.rrule ? Number(/INTERVAL=(\d+)/.exec(t.rrule)?.[1] ?? 1) : 0;
    return { t, last, days, every };
  }).sort((a, b) => a.days - b.days || (a.t.starts_at ?? '~').localeCompare(b.t.starts_at ?? '~'));
  const evRange = useCalendarRange(today, addDays(today, 90));
  const evRows = (evRange.data?.events ?? []).filter((e) => e.ends_at >= new Date().toISOString()).map((e) => {
    const d = dayKeyOf(e.starts_at) < today ? today : dayKeyOf(e.starts_at);
    return { e, day: d, days: Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86_400_000) };
  });
  type Item = { kind: 't'; r: (typeof rows)[number]; days: number; at: string } | { kind: 'e'; r: (typeof evRows)[number]; days: number; at: string };
  const items: Item[] = [
    ...rows.map((r) => ({ kind: 't' as const, r, days: r.days, at: r.t.starts_at ?? '~' })),
    ...evRows.map((r) => ({ kind: 'e' as const, r, days: r.days, at: r.e.all_day ? '' : r.e.starts_at })),
  ].sort((a, b) => a.days - b.days || a.at.localeCompare(b.at));
  const upcoming = items.filter((r) => r.days >= 0);
  const overdue = items.filter((r) => r.days < 0);
  const [allOpen, setAllOpen] = useState(false);
  const shown = allOpen ? [...upcoming, ...overdue] : upcoming.slice(0, 2);
  const { openEvent } = useEditors();
  const save = useSaveTask();
  const { openTask } = useEditors();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ title: '', day: today, time: '09:00', rrule: '', rem: '0', email: false });
  if (!hp.visible('routines')) return null;
  async function add() {
    if (!f.title.trim()) return toast.fail(new Error('What should we remind you of? Write a title.'));
    try {
      const [h, m] = f.time.split(':').map(Number);
      const starts_at = f.time ? toInstant(f.day || today, h * 60 + m) : null;
      await save.mutateAsync({ title: f.title.trim(), due_date: f.day || today, starts_at, ends_at: starts_at ? new Date(Date.parse(starts_at) + 15 * 60000).toISOString() : null, rrule: f.rrule || null, notify_email: f.email, category: 'Personal', priority: 'medium', status: 'todo', reminderMinutes: Number(f.rem) });
      toast.ok('Reminder added'); setF({ title: '', day: today, time: '09:00', rrule: '', rem: f.rem, email: f.email }); setAdding(false);
    } catch (x) { toast.fail(x); }
  }
  return (
    <section className="glass panel">
      <div className="panel-head"><h2 data-ico="bell">{hp.title('routines', 'Reminders')}</h2><span className="row" style={{ gap: 6 }}><span className="count">{rows.length}</span><button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding((v) => !v)}><Plus size={14} />Add</button></span></div>
      {adding && (
        <div className="card" style={{ display: 'grid', gap: 8, marginBottom: 10 }}>
          <input id="rm-title" className="input" autoFocus placeholder="e.g. Take vitamin D, pay the bill, call Ayşe" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <div className="grid-2">
            <input id="rm-day" type="date" className="input" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
            <input id="rm-time" type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
          </div>
          <div className="grid-2">
            <select id="rm-rr" className="select" value={f.rrule} onChange={(e) => setF({ ...f, rrule: e.target.value })}>{Object.entries(RRULE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select id="rm-rem" className="select" value={f.rem} onChange={(e) => setF({ ...f, rem: e.target.value })}>{REMINDER_OPTIONS.filter(([k]) => k !== '').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
          <div className="row"><button type="button" className={`btn btn-sm ${f.email ? 'btn-primary' : 'btn-glass'}`} aria-pressed={f.email} onClick={() => setF({ ...f, email: !f.email })}>{f.email ? <MailCheck size={14} /> : <Mail size={14} />}{f.email ? 'Email reminder on' : 'Also email me'}</button><button type="button" className="btn btn-primary btn-sm" onClick={add} disabled={save.isPending}><Check size={14} />Save</button><button type="button" className="btn btn-glass btn-sm" onClick={() => openTask({ due_date: f.day || today, rrule: f.rrule || null, title: f.title })}><ListPlus size={14} />Details</button></div>
        </div>
      )}
      {!items.length && !adding && <p className="small muted" style={{ margin: 0 }}>No upcoming tasks or reminders. Use “Add” to set up a repeating (daily, weekly, monthly) or one-time reminder.</p>}
      <div style={{ display: 'grid', gap: 8 }}>
        {shown.map((it) => it.kind === 'e' ? (
          <div key={'e' + it.r.e.id} className={`routine${it.days <= 1 ? ' soon' : ''}`}>
            <div style={{ minWidth: 0, cursor: 'pointer' }} role="button" tabIndex={0} onClick={() => openEvent(it.r.e)} onKeyDown={(e) => e.key === 'Enter' && openEvent(it.r.e)}>
              <b>{it.r.e.title}</b>
              <div className="small muted">{formatShort(it.r.day)}{it.r.e.all_day ? '' : ` · ${hhmm(minutesOf(it.r.e.starts_at))}`} · {it.days === 0 ? 'today' : it.days === 1 ? 'tomorrow' : `in ${it.days} days`}</div>
            </div>
            <button type="button" className="btn btn-glass btn-sm" aria-label="Open event" onClick={() => openEvent(it.r.e)}><CalendarPlus size={14} /></button>
          </div>
        ) : (({ t, last, days, every }) => (
          <div key={t.id} className={`routine${days <= 1 ? ' soon' : ''}`}>
            <div style={{ minWidth: 0, cursor: 'pointer' }} role="button" tabIndex={0} onClick={() => openTask(t)} onKeyDown={(e) => e.key === 'Enter' && openTask(t)}>
              <b>{t.title}</b>
              <div className="small muted">{last ? `Last: ${formatShort(dayKeyOf(last.completed_at!))} · ` : ''}Next: {formatShort(t.due_date!)} · {days < 0 ? `${-days} days overdue` : days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}{every > 1 ? ` · every ${every} days` : ''}{t.notify_email ? ' · ✉' : ''}</div>
            </div>
            <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
              <button type="button" className={`btn btn-sm ${t.notify_email ? 'btn-primary' : 'btn-glass'}`} aria-pressed={!!t.notify_email} aria-label={t.notify_email ? 'Email reminder on' : 'Also email me'}
                onClick={async () => { try { await save.mutateAsync({ id: t.id, title: t.title, notify_email: !t.notify_email }); toast.ok(t.notify_email ? 'Email reminder off' : 'Email reminder on'); } catch (x) { toast.fail(x); } }}>{t.notify_email ? <MailCheck size={14} /> : <Mail size={14} />}</button>
              <button type="button" className={`btn btn-sm ${days <= 1 ? 'btn-primary' : 'btn-glass'}`} title={days > 1 ? 'Done early? The next date counts from today' : 'Done'}
                onClick={async () => { try { await complete.mutateAsync({ id: t.id, done: true }); toast.ok(t.rrule ? 'Done, next date is ready' : 'Done'); } catch (x) { toast.fail(x); } }}><Check size={14} />Done</button>
            </span>
          </div>
        ))(it.r))}
      </div>
      {items.length > shown.length || allOpen ? <button type="button" className="btn btn-glass btn-sm" style={{ marginTop: 8 }} onClick={() => setAllOpen((v) => !v)}><ListPlus size={14} />{allOpen ? 'Show next 5' : `Show all (${items.length})`}</button> : null}
    </section>
  );
}

/** This Week: her günün gerçek içeriği (tatil adı, etkinlik, görev, hatırlatma); hepsi tıklanabilir, boş günde “+” ile ekle. */
function WeekStrip({ wk, today, data, hol }: { wk: string; today: string; data?: import('../lib/data').CalData; hol: Map<string, import('../lib/types').Holiday[]> }) {
  const { openTask, openEvent } = useEditors();
  const nav = useNavigate();
  return (
    <div className="week-strip">
      {Array.from({ length: 7 }, (_, i) => {
        const k = addDays(wk, i);
        const d = WEEKDAYS_SHORT[weekdayOf(k)];
        type Chip = { id: string; label: string; cls: string; run: () => void };
        const chips: Chip[] = [
          ...(hol.get(k) ?? []).filter((h) => h.kind !== 'observance' || h.country === 'US').map((h) => ({ id: h.id, label: `${flag(h.country)} ${h.country === 'US' ? h.name : h.local_name}`, cls: 'h', run: () => nav(`/day/${k}`) })),
          ...(data?.events ?? []).filter((e) => dayKeyOf(e.starts_at) <= k && dayKeyOf(e.ends_at) >= k).map((e) => ({ id: e.id, label: `${e.all_day ? '' : hhmm(minutesOf(e.starts_at)) + ' '}${e.title}`, cls: 'e', run: () => openEvent(e) })),
          ...(data?.tasks ?? []).filter((t) => t.status !== 'cancelled' && (t.starts_at ? dayKeyOf(t.starts_at) === k : t.due_date === k)).map((t) => ({ id: t.id, label: `${t.starts_at ? hhmm(minutesOf(t.starts_at)) + ' ' : ''}${t.title}`, cls: `t${t.status === 'done' ? ' done' : ''}`, run: () => openTask(t) })),
          ...(data?.extras ?? []).filter((x) => x.day === k).map((x) => ({ id: x.id, label: x.label, cls: 'x', run: () => (x.href ? nav(`/${x.href}`) : nav(`/day/${k}`)) })),
        ];
        return (
          <div key={k} className={`wday${k === today ? ' today' : k < today ? ' past' : ''}`}>
            <Link to={`/day/${k}`} className="wd-head"><span className="small">{d}</span><b className={k === today ? 'bugun-top' : undefined} data-g={k === today ? 'dial' : undefined}>{Number(k.slice(8))}</b></Link>
            <div className="wd-list">
              {chips.slice(0, 4).map((c) => <button type="button" key={c.id} className={`wd-chip ${c.cls}`} title={c.label} onClick={c.run}>{c.label}</button>)}
              {chips.length > 4 && <Link to={`/day/${k}`} className="wd-more">+{chips.length - 4} more</Link>}
              <button type="button" className="wd-add" aria-label={`Add for ${formatShort(k)}`} title="Add a task to this day" onClick={() => openTask({ due_date: k })}><Plus size={12} /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Bugünün özeti: tarih, sayılar ve tamamlanma halkası (kristal). */

/** Mini ay takvimi: her günde görev / etkinlik / fırsat / tatil noktaları; güne tıklayınca günlük plan açılır. */
function MiniMonth() {
  const today = todayKey();
  const [anchor, setAnchor] = useState(() => startOfMonth(today));
  const start = startOfWeek(anchor);
  const end = addDays(start, 41);
  const cal = useCalendarRange(start, end);
  const hol = useHolidays(start, end);
  const { y, m } = parseKey(anchor);
  const mark = new Map<string, Set<string>>();
  const add = (k: string, c: string) => { if (!mark.has(k)) mark.set(k, new Set()); mark.get(k)!.add(c); };
  for (const t of cal.data?.tasks ?? []) { if (t.status === 'cancelled') continue; const k = t.starts_at ? dayKeyOf(t.starts_at) : t.due_date; if (k) add(k, 't'); }
  for (const e of cal.data?.events ?? []) { let k = dayKeyOf(e.starts_at); const z = dayKeyOf(e.ends_at); for (let i = 0; i < 40 && k <= z; i++) { add(k, 'e'); k = addDays(k, 1); } }
  for (const d of cal.data?.oppDates ?? []) add(d.day, 'o');
  for (const [k, hs] of hol.byDay) if (hs.some((h) => h.kind === 'public')) add(k, 'h');
  return (
    <section className="glass panel cr-month">
      <div className="panel-head">
        <h2>{MONTHS[m]} {y}</h2>
        <span className="row" style={{ gap: 4 }}>
          <button type="button" className="btn btn-glass icon-btn" aria-label="Previous month" onClick={() => setAnchor(addMonths(anchor, -1))}><ChevronLeft size={16} /></button>
          <button type="button" className="btn btn-glass icon-btn" aria-label="Next month" onClick={() => setAnchor(addMonths(anchor, 1))}><ChevronRight size={16} /></button>
          <button type="button" className="btn btn-glass btn-sm" onClick={() => setAnchor(startOfMonth(today))}>Today</button>
        </span>
      </div>
      <div className="cr-mm" role="grid" aria-label={`${MONTHS[m]} ${y}`}>
        {weekHead().map((d, i) => <span key={i} className="cr-mm-h">{d}</span>)}
        {Array.from({ length: 42 }, (_, i) => {
          const k = addDays(start, i);
          const out = parseKey(k).m !== m;
          const dots = [...(mark.get(k) ?? [])];
          return (
            <Link key={k} to={`/day/${k}`} className={`cr-mm-d${out ? ' out' : ''}${k === today ? ' today' : ''}`} aria-label={`${formatShort(k)}${dots.length ? `, ${dots.length} kinds of entries` : ''}`}>
              <span className={k === today ? 'bugun-top' : undefined} data-g={k === today ? 'dial' : undefined}>{Number(k.slice(8))}</span>
              {dots.length > 0 && <i className="cr-mm-dots">{dots.slice(0, 3).map((c) => <b key={c} className={c} />)}</i>}
            </Link>
          );
        })}
      </div>
      <div className="cr-mm-leg small"><span><b className="t" />Task</span><span><b className="e" />Event</span><span><b className="o" />Application</span><span><b className="h" />Holiday</span></div>
    </section>
  );
}

/** First steps for a brand-new account (no projects yet); "Got it" hides it for good. */
function Welcome() {
  const profile = useProfile();
  const projects = useProjects();
  const write = usePrefsWriter();
  const { openTask } = useEditors();
  const nav = useNavigate();
  if (!profile.data || !projects.data || projects.data.length > 0 || profile.data.ui_prefs?.welcomed) return null;
  const steps: [typeof UserRound, string, string, () => void][] = [
    [UserRound, 'Make it yours', 'Your colours, photo and background', () => nav('/welcome')],
    [ListPlus, 'Plan your day', 'Add your first task', () => openTask({ due_date: todayKey() })],
    [BookHeart, 'Write today’s page', 'Your journal for today', () => nav(`/day/${todayKey()}`)],
    [FolderHeart, 'Start a project', 'Exhibitions, collections, ideas', () => nav('/projects')],
  ];
  return (
    <section className="glass panel welcome">
      <div className="panel-head"><h2>Welcome to your journal ✦</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => write((u) => ({ ...u, welcomed: true }))}><Check size={14} />Got it</button></div>
      <p className="small muted" style={{ marginTop: -6 }}>Everything here is private to you. A few first steps:</p>
      <div className="welcome-steps">
        {steps.map(([I, t, d, run]) => (
          <button key={t} type="button" className="welcome-step" onClick={run}><span className="welcome-ic" aria-hidden="true"><I size={18} /></span><b>{t}</b><span className="small muted">{d}</span></button>
        ))}
      </div>
    </section>
  );
}
