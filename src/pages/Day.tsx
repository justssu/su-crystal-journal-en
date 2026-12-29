import { SesDugme } from '../su19/ses/SesKaydi';
import { Zaman } from '../components/Zaman';
import { DosyaCalar, YoldakiSesler } from '../su19/ses/SesCalar';
import React, { useEffect, useRef, useState, type DragEvent, type PointerEvent as RPE } from 'react';
import { InkPreview } from '../su19/ink';
import { Brush, Check, Repeat, CalendarDays, ChevronLeft, ChevronRight, LayoutTemplate, Plus, Link2, FileText, Music, Film, StickyNote, Trash2, Maximize2, Upload, ExternalLink, CalendarCheck, MapPin, RefreshCw, X } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { PageHead } from '../components/Shell';
import { useEditors } from '../components/Editors';
import { useCompleteTask, type CalData, enrichJournalDay, locateCity, ensureJournalDay, ensureJournalPage, linkFile, pageHref, uploadFile, useAllPages, useCalendarRange, useFiles, useHolidays, useJournal, useJournalPage, useOverdue, usePostsRange, useProjects, useSignedUrl, useSoftDelete, useTasks } from '../lib/data';
import { LastNight } from '../su19/DayPlan';
import { TagPicker } from '../components/TagPicker';
import { MOOD_RENK } from '../su19/HomeBoxes';
import { Dab } from '../su19/parts';
import { TimeGrid, movedTimes } from '../components/TimeGrid';
import { TaskRow } from '../components/TaskRow';
import { enYeni } from '../su19/life';
import { QuickAdd } from '../components/QuickAdd';
import { ConfirmButton, Field, formatBytes, useToast } from '../components/ui';
import { RecordMenu } from '../components/RecordMenu';
import { TemplatePicker } from '../components/TemplateUI';
import { applyJournal, useTemplatesFor, type PageSnap, type Template } from '../lib/templates';
import { MediaSources } from '../components/Media';
import { gridItems, useGridHandlers } from './Calendar';
import { getPref, setPref } from '../lib/prefs';
import { EditableItem, Sortable, useEditMode, useLayout } from '../lib/layout';
import { useGeriAl } from '../components/editor/geriAl';
import { BlockEditor } from '../components/editor/BlockEditor';
import { addDays, dayKeyOf, formatLong, isValidKey, todayKey, type DayKey, hhmm, minutesOf } from '../lib/dates';
import { supabase } from '../lib/supabase';
import { countryName, flag } from '../lib/countries';
import { PLATFORM_LABEL, POST_STATUS_LABEL, type BlockKind, type FileRec, type JournalBlock } from '../lib/types';

export default function DayPage() {
  const { date } = useParams();
  if (!isValidKey(date)) return <Navigate to={`/day/${todayKey()}`} replace />;
  return <DayInner day={date} key={date} />;
}

const DAY_SECTIONS: [string, string][] = [['agenda', 'This day'], ['plan', 'Hourly plan'], ['gaps', 'From last night'], ['goal', 'Daily goal'], ['mood', 'Mood'], ['general', 'Someday · no date'], ['pending', 'Pending tasks'], ['posts', 'Social media posts'], ['journal', 'Journal'], ['fromday', 'From this day']];
const MOODS: [string, string][] = [['radiant', '🤩'], ['happy', '😊'], ['calm', '😌'], ['tired', '😴'], ['sad', '😢'], ['anxious', '😟'], ['angry', '😤'], ['inspired', '✨']];
export const MOOD_LABEL: Record<string, string> = { radiant: 'Radiant', happy: 'Happy', calm: 'Calm', tired: 'Tired', sad: 'Sad', anxious: 'Anxious', angry: 'Angry', inspired: 'Inspired' };

/** Ruh hali: tek dokunuşla seç (journal_days.mood). */
function MoodPanel({ day, title }: { day: DayKey; title: string }) {
  const j = useJournal(day);
  const qc = useQueryClient();
  const toast = useToast();
  const cur = j.data?.day?.mood ?? null;
  const jd = j.data?.day;
  const [auto, setAuto] = useState(() => getPref('autoPlace', '0') === '1');
  useEffect(() => { if (jd && !jd.weather && day === todayKey()) void enrichJournalDay(jd); }, [jd?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function addPlace() {
    setPref('autoPlace', '1'); setAuto(true);
    try { const city = await locateCity(); if (!city) return; const d = await ensureJournalDay(day); await supabase.from('journal_days').update({ place: city }).eq('id', d.id); qc.invalidateQueries({ queryKey: ['journal'] }); toast.ok(`📍 ${city}`); }
    catch { toast.fail(new Error('Location permission was not given')); }
  }
  const [picking, setPicking] = useState(false);
  async function set(m: string, keep = false) {
    try { const jd = await ensureJournalDay(day); const { error } = await supabase.from('journal_days').update({ mood: cur === m && !keep ? null : m }).eq('id', jd.id); if (error) throw error; qc.invalidateQueries({ queryKey: ['journal'] }); } catch (x) { toast.fail(x); }
  }
  return (
    <section className="glass panel">
      <div className="panel-head"><h2>{title}</h2></div>
      {(jd?.weather || jd?.place || (!auto && day === todayKey())) && (
        <div className="row small muted day-meta">
          {jd?.weather && <span className="chip">{jd.weather.label === 'Clear' ? '☀' : jd.weather.label === 'Rainy' ? '🌧' : jd.weather.label === 'Snowy' ? '❄' : '☁'} {jd.weather.temp}° {jd.weather.label}{jd.weather.city ? ` · ${jd.weather.city}` : ''}</span>}
          {jd?.place && <span className="chip"><MapPin size={12} />{jd.place}</span>}
          {!auto && day === todayKey() && !jd?.place && <button type="button" className="btn btn-ghost btn-sm" onClick={addPlace}><MapPin size={13} />Add my location</button>}
        </div>
      )}
      {cur && !picking ? (
        <button type="button" className={`mood-orb m-${cur}`} onClick={() => setPicking(true)} aria-label={`Mood: ${MOOD_LABEL[cur] ?? cur}. Tap to change`} title="Tap to change">
          <Dab renk={MOOD_RENK[cur] ?? 'krom'} size={52} />
          <span className="mood-orb-t"><b>{MOOD_LABEL[cur] ?? cur}</b><span className="small muted"><RefreshCw size={11} /> Tap to change</span></span>
        </button>
      ) : (
        <div className="moods" role="radiogroup" aria-label={title}>
          {MOODS.map(([k]) => <button key={k} type="button" role="radio" aria-checked={cur === k} className={`mood m-${k}${cur === k ? ' on' : ''}`} title={MOOD_LABEL[k]} aria-label={MOOD_LABEL[k]} onClick={() => { void set(k, true); setPicking(false); }}><Dab renk={MOOD_RENK[k] ?? 'krom'} size={34} /><small>{MOOD_LABEL[k]}</small></button>)}
          {cur && <button type="button" className="mood mood-clear" title="Clear mood" aria-label="Clear mood" onClick={() => { void set(cur); setPicking(false); }}><X size={16} /><small>Clear</small></button>}
        </div>
      )}
    </section>
  );
}

/** "Bu günden": o gün uygulamaya yüklenen görseller ve yayınlanan gönderiler. */
function FromThisDay({ day, title }: { day: DayKey; title: string }) {
  const files = useFiles();
  const posts = usePostsRange(day, day);
  const imgs = (files.data ?? []).filter((f) => f.mime.startsWith('image/') && dayKeyOf(f.created_at) === day).slice(0, 12);
  const pub = (posts.data ?? []).filter((p) => p.status === 'published');
  if (!imgs.length && !pub.length) return null;
  return (
    <section className="glass panel">
      <div className="panel-head"><h2>{title}</h2><span className="count">{imgs.length + pub.length}</span></div>
      {imgs.length > 0 && <div className="fromday-grid">{imgs.map((f) => <Link key={f.id} to="/files" className="fromday-img zamanli"><Thumb file={f} /><Zaman at={f.created_at} saat /></Link>)}</div>}
      {pub.length > 0 && <div className="task-list" style={{ marginTop: 8 }}>{pub.map((p) => <div key={p.id} className="task-row"><div className="t"><b>✦ {p.title}</b><div className="meta"><span>Published</span>{p.post_targets?.map((t) => <span key={t.id}>{PLATFORM_LABEL[t.platform]}</span>)}</div></div></div>)}</div>}
    </section>
  );
}

/** Everything planned for one day in one checkable list: events, timed and untimed tasks, repeats, follow-ups. */
function DayAgenda({ day, data, title }: { day: DayKey; data?: CalData; title: string }) {
  const { openTask, openEvent } = useEditors();
  const complete = useCompleteTask();
  const toast = useToast();
  const today = todayKey();
  const tasks = (data?.tasks ?? []).filter((t) => t.status !== 'cancelled' && !t.parent_task_id);
  const real = new Set(tasks.map((t) => t.id));
  // what she wrote on this day belongs here too, whatever day it is meant for, with its state of now
  const yazilan = (useTasks().data ?? []).filter((t) => !real.has(t.id) && !t.parent_task_id && t.status !== 'cancelled' && dayKeyOf(t.created_at) === day).sort(enYeni);
  const events = data?.events ?? [];
  const extras = (data?.extras ?? []).filter((x) => x.day === day && !(x.kind === 'repeat' && x.task && real.has(x.task.id)));
  const mins = (iso?: string | null) => (iso ? minutesOf(iso) : -1);
  const timed = [
    ...events.filter((e) => !e.all_day).map((e) => ({ k: `e${e.id}`, m: mins(e.starts_at), node: (
      <div key={`e${e.id}`} className="task-row" role="button" tabIndex={0} onClick={() => openEvent(e)} onKeyDown={(k) => k.key === 'Enter' && openEvent(e)}>
        <span className="check ghost" aria-hidden><CalendarDays size={12} /></span>
        <div className="t"><b>{e.title}</b><div className="meta"><span className="mono">{hhmm(minutesOf(e.starts_at))}{e.ends_at ? `–${hhmm(minutesOf(e.ends_at))}` : ''}</span><span>Event</span></div></div>
      </div>) })),
    ...tasks.filter((t) => t.starts_at).map((t) => ({ k: t.id, m: mins(t.starts_at), node: <TaskRow key={t.id} task={t} /> })),
    ...extras.filter((x) => x.kind === 'repeat' && x.task?.starts_at).map((x) => ({ k: x.id, m: mins(x.task!.starts_at), node: repeatRow(x) })),
  ].sort((a, b) => a.m - b.m);
  const untimed = tasks.filter((t) => !t.starts_at);
  const reps = extras.filter((x) => x.kind === 'repeat' && !x.task?.starts_at);
  const others = extras.filter((x) => x.kind !== 'repeat');
  const allDay = events.filter((e) => e.all_day);
  const doneN = [...tasks, ...yazilan].filter((t) => t.status === 'done').length;
  const total = tasks.length + yazilan.length + extras.filter((x) => x.kind === 'repeat').length;

  function repeatRow(x: NonNullable<CalData['extras']>[number]) {
    const t = x.task!;
    const open = () => openTask(t);
    return (
      <div key={x.id} className="task-row" role="button" tabIndex={0} onClick={open} onKeyDown={(k) => k.key === 'Enter' && open()}>
        <button type="button" className="check" aria-label="Complete"
          onClick={async (e) => {
            e.stopPropagation();
            if (day > today) { toast.ok('This repeat can be ticked on its day'); return; }
            try { await complete.mutateAsync({ id: t.id, done: true }); toast.ok('Done, next occurrence added'); } catch (er) { toast.fail(er); }
          }} />
        <div className="t"><b>{t.title}</b><div className="meta">{t.starts_at && <span className="mono">{hhmm(minutesOf(t.starts_at))}</span>}<span><Repeat size={12} /> Repeats</span></div></div>
      </div>
    );
  }

  return (
    <section className="glass panel todo-box day-agenda">
      <div className="panel-head"><h2>{title}</h2><span className="count">{doneN}/{total}</span></div>
      <p className="small muted todo-sub">Everything planned for this day in one list. Tick what is done; tap a row to open it.</p>
      <QuickAdd placeholder="To-do…" fields={{ due_date: day }} />
      {allDay.length > 0 && <div className="row" style={{ margin: '8px 0' }}>{allDay.map((e) => <button type="button" key={e.id} className="pill event" style={{ fontSize: 13, padding: '4px 10px', cursor: 'pointer', border: 0 }} onClick={() => openEvent(e)}><CalendarDays size={12} /> {e.title}</button>)}</div>}
      {total + timed.length + others.length === 0 && allDay.length === 0 ? <p className="small muted">Nothing planned for this day yet.</p> : (
        <div className="task-list">
          {timed.map((i) => i.node)}
          {untimed.map((t) => <TaskRow key={t.id} task={t} />)}
          {reps.map(repeatRow)}
          {yazilan.length > 0 && <p className="small muted" style={{ margin: '10px 0 2px' }}>Written on this day</p>}
          {yazilan.map((t) => <TaskRow key={t.id} task={t} tam />)}
          {others.map((x) => (
            <div key={x.id} className="task-row" role={x.href ? 'button' : undefined} tabIndex={x.href ? 0 : undefined} onClick={x.href ? () => window.location.assign(`${import.meta.env.BASE_URL}${x.href}`) : undefined}>
              <span className="check ghost" aria-hidden><Check size={12} /></span>
              <div className="t"><b>{x.label}</b></div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function DayInner({ day }: { day: DayKey }) {
  const nav = useNavigate();
  const { openTask, openEvent, openPost } = useEditors();
  const data = useCalendarRange(day, day);
  const hol = useHolidays(day, day);
  const overdue = useOverdue();
  const onMove = useGridHandlers();
  const isToday = day === todayKey();
  const hs = hol.byDay.get(day) ?? [];
  const allDayEvents = (data.data?.events ?? []).filter((e) => e.all_day);
  const allTasks = useTasks();
  const general = (allTasks.data ?? []).filter((t) => !t.due_date && !t.starts_at && !t.parent_task_id && t.status !== 'done' && t.status !== 'cancelled');

  const edit = useEditMode();
  const lay = useLayout('day', DAY_SECTIONS.map(([id, label]) => ({ id, label })));
  const T = (id: string, d: string) => lay.nameOf(id, d);
  const sections: Record<string, React.ReactNode> = {
    agenda: <DayAgenda day={day} data={data.data} title={T('agenda', 'This day')} />,
    plan: (
        <section className="glass panel">
          <div className="panel-head"><h2>{T('plan', 'Hourly plan')}</h2><span className="small muted">08:00 – 23:00</span></div>
          {allDayEvents.length > 0 && <div className="row" style={{ marginBottom: 10 }}>{allDayEvents.map((e) => <button type="button" key={e.id} className="pill event" style={{ fontSize: 13, padding: '4px 10px', cursor: 'pointer', border: 0 }} onClick={() => openEvent(e)}>{e.title}</button>)}</div>}
          <TimeGrid days={[day]} items={gridItems(data.data)} onMove={onMove}
            onOpen={(it) => (it.kind === 'task' ? openTask(it.rec) : openEvent(it.rec))}
            onCreate={(d, s) => { const t = movedTimes(d, s, s + 60); openTask({ due_date: d, ...t }); }} />
        </section>
    ),
    gaps: <LastNight day={day} />,
    goal: <JournalPanel day={day} part="goal" title={T('goal', 'Daily goal')} />,
    mood: <MoodPanel day={day} title={T('mood', 'Mood')} />,
    pending: isToday && (overdue.data?.length ?? 0) > 0 ? (
            <section className="glass panel">
              <div className="panel-head"><h2>{T('pending', 'Pending tasks')}</h2><span className="count">{overdue.data!.length}</span></div>
              <p className="small muted" style={{ marginTop: -6 }}>Unfinished tasks don’t disappear. Move them to today, postpone or cancel them.</p>
              <div className="task-list">{overdue.data!.map((t) => <TaskRow key={t.id} task={t} overdue />)}</div>
            </section>
    ) : null,
    general: (
          <section className="glass panel todo-box general">
            <div className="panel-head"><h2>{T('general', 'Someday · no date')}</h2><span className="count">{general.length}</span></div>
            <p className="small muted todo-sub">Ideas and errands without a date. They never show on a day until you give them one — then they appear under This day.</p>
            <QuickAdd placeholder="Someday…" fields={{}} />
            {general.length > 0 && <div className="task-list">{general.map((t) => <TaskRow key={t.id} task={t} />)}</div>}
          </section>
    ),
    posts: (
          <section className="glass panel">
            <div className="panel-head"><h2>{T('posts', 'Social media posts')}</h2><button type="button" className="btn btn-glass btn-sm" onClick={() => openPost({ scheduled_at: movedTimes(day, 19 * 60, 19 * 60).starts_at })}><Plus size={13} />Content</button></div>
            {(data.data?.posts ?? []).length === 0 ? <p className="small muted">No posts scheduled for this day.</p> : (
              <div className="task-list">{data.data!.posts.map((p) => (
                <div key={p.id} className="task-row" onClick={() => openPost(p)} role="button" tabIndex={0}>
                  <div className="t"><b>{p.title}</b><div className="meta"><span className="mono">{hhmm(minutesOf(p.scheduled_at!))}</span><span>{POST_STATUS_LABEL[p.status]}</span>{p.post_targets?.map((t) => <span key={t.id}>{PLATFORM_LABEL[t.platform]}</span>)}</div></div>
                </div>
              ))}</div>
            )}
          </section>
    ),
    journal: <JournalPanel day={day} part="journal" title={T('journal', 'Journal')} />,
    fromday: <FromThisDay day={day} title={T('fromday', 'From this day')} />,
  };

  return (
    <>
      <PageHead title={<>{formatLong(day)}{isToday && <span className="bugun-et">today</span>}</>}>
        <div className="row" style={{ gap: 4 }}>
          <button type="button" className="btn btn-glass icon-btn" onClick={() => nav(`/day/${addDays(day, -1)}`)} aria-label="Previous day"><ChevronLeft size={18} /></button>
          {!isToday && <Link className="btn btn-glass btn-sm" to={`/day/${todayKey()}`}><CalendarCheck size={14} />Today</Link>}
          <button type="button" className="btn btn-glass icon-btn" onClick={() => nav(`/day/${addDays(day, 1)}`)} aria-label="Next day"><ChevronRight size={18} /></button>
        </div>
        <button type="button" className="btn btn-glass" onClick={() => openEvent({ starts_at: movedTimes(day, 600, 660).starts_at, ends_at: movedTimes(day, 600, 660).ends_at })}><Plus size={15} />Event</button>
        <button type="button" className="btn btn-primary" onClick={() => openTask({ due_date: day })}><Plus size={15} />Task</button>
      </PageHead>

      {hs.length > 0 && (
        <div className="hol-banner">
          {hs.filter((h) => h.country === 'TR').map((h) => (
            <span key={h.id} className="chip" style={{ background: 'var(--blush-100)', color: 'var(--rose-700)' }} title={h.note ?? ''}>
              🇹🇷 {h.local_name}{h.kind === 'half_day' ? ' (half day)' : h.kind === 'observance' ? ' (special day)' : ''}{h.certainty !== 'confirmed' ? ' · unconfirmed' : ''}
            </span>
          ))}
          {hs.filter((h) => h.country !== 'TR').length > 0 && (
            <details className="chip" style={{ cursor: 'pointer' }}>
              <summary>{hs.filter((h) => h.country !== 'TR').length} countries with official holidays</summary>
              <div style={{ display: 'grid', gap: 2, marginTop: 6, fontWeight: 400 }}>
                {hs.filter((h) => h.country !== 'TR').map((h) => <span key={h.id}>{flag(h.country)} {countryName(h.country)}: {h.local_name}</span>)}
              </div>
            </details>
          )}
        </div>
      )}

      <Sortable ids={lay.items.map((i) => i.id)} onMove={lay.move} disabled={!edit.on}>
        <div className="day-grid day-flow">
          {lay.items.map((it) => {
            const node = sections[it.id];
            if (!node && !edit.on) return null;
            return <EditableItem key={it.id} item={it} lay={lay} className={`day-sec day-${it.id}`}>{node ?? <section className="glass panel"><p className="small muted">{it.name} · nothing to show today</p></section>}</EditableItem>;
          })}
        </div>
      </Sortable>
    </>
  );
}

// ── Journal ─────────────────────────────────────────────
function kindOf(mime: string): BlockKind {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  return 'document';
}

function JournalPanel({ day, part, title }: { day: DayKey; part: 'goal' | 'journal'; title: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const j = useJournal(day);
  const files = useFiles();
  const delBlock = useSoftDelete('journal_blocks');
  const [goal, setGoal] = useState('');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setGoal(j.data?.day?.goal ?? ''); }, [j.data?.day?.goal]);
  const blocks = j.data?.blocks ?? [];
  const images = blocks.filter((b) => b.kind === 'image' || b.kind === 'video');
  const others = blocks.filter((b) => b.kind !== 'image' && b.kind !== 'video');
  const fileMap = new Map((files.data ?? []).map((f) => [f.id, f]));
  const refresh = () => qc.invalidateQueries({ queryKey: ['journal'] });

  async function addBlock(b: Partial<JournalBlock>) {
    const jd = await ensureJournalDay(day);
    const { error } = await supabase.from('journal_blocks').insert({ day_id: jd.id, position: (blocks.at(-1)?.position ?? 0) + 1, ...b });
    if (error) throw error;
    refresh();
  }
  async function saveGoal() {
    if ((j.data?.day?.goal ?? '') === goal) return;
    try { const jd = await ensureJournalDay(day); const { error } = await supabase.from('journal_days').update({ goal: goal || null }).eq('id', jd.id); if (error) throw error; refresh(); toast.ok('Daily goal saved'); } catch (x) { toast.fail(x); }
  }
  async function onFiles(list: FileList | File[] | FileRec[] | null) {
    if (!list?.length) return;
    setBusy(true);
    try {
      const jd = await ensureJournalDay(day);
      let reusedCount = 0;
      let pos = (blocks.at(-1)?.position ?? 0) + 1;
      for (const f of Array.from(list as ArrayLike<File | FileRec>)) {
        let rec: FileRec;
        if (f instanceof File) {
          if (f.size > 1024 ** 3) { toast.fail(new Error(`${f.name} exceeds the 1 GB limit`)); continue; }
          const r = await uploadFile(f);
          if (r.reused) reusedCount++;
          rec = r.rec;
        } else rec = f;
        await linkFile(rec.id, 'journal_day', jd.id);
        await addBlock({ kind: kindOf(rec.mime), title: rec.title, file_id: rec.id, size: 'm', position: pos++ });
      }
      qc.invalidateQueries({ queryKey: ['files'] });
      toast.ok(reusedCount ? `Added (${reusedCount} files already existed and weren’t re-uploaded)` : 'Files added');
    } catch (x) { toast.fail(x); } finally { setBusy(false); }
  }
  async function updateBlock(id: string, patch: Partial<JournalBlock>) {
    const { error } = await supabase.from('journal_blocks').update(patch).eq('id', id);
    if (error) toast.fail(error); else refresh();
  }
  async function reorder(fromId: string, toId: string) {
    const list = [...images];
    const from = list.findIndex((b) => b.id === fromId), to = list.findIndex((b) => b.id === toId);
    if (from < 0 || to < 0 || from === to) return;
    const [m] = list.splice(from, 1); list.splice(to, 0, m);
    const positions = images.map((b) => b.position).sort((a, b) => a - b);
    await Promise.all(list.map((b, i) => b.position !== positions[i] ? supabase.from('journal_blocks').update({ position: positions[i] }).eq('id', b.id) : null));
    refresh();
  }

  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); };

  if (part === 'goal') return (
    <section className="glass panel">
      <Field label={title}>
        <input id="goal" className="goal" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={saveGoal} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} placeholder="Today’s goal…" />
      </Field>
    </section>
  );
  return (
    <section className="glass panel">
      <div className="panel-head"><h2>{title}</h2></div>

      <JournalEditor day={day} />
      <div className="journal-blocks" style={{ marginTop: 16 }}>
        {images.length > 0 && <Gallery items={images} fileMap={fileMap} onResize={(b) => updateBlock(b.id, { size: b.size === 's' ? 'm' : b.size === 'm' ? 'l' : 's' })} onDelete={(b) => delBlock.mutate(b.id)} onReorder={reorder} />}
        {others.map((b) => <BlockCard key={b.id} b={b} file={b.file_id ? fileMap.get(b.file_id) : undefined} onDelete={() => delBlock.mutate(b.id)} />)}
      </div>

      <div className={`dropzone${over ? ' over' : ''}`} style={{ marginTop: 14 }} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <Upload size={18} /> {busy ? 'Loading…' : 'Drop files here or'}{' '}
        <MediaSources id="j-files" busy={busy} accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.txt,.md,.pages,.key,.xls,.xlsx" onFiles={onFiles} onPicked={onFiles} />
        <div className="small" style={{ marginTop: 4 }}>Photo, video, audio, PDF, document · the same file isn’t uploaded twice</div>
      </div>

    </section>
  );
}

/** Günlük yazısı: o güne ait sayfa, ortak blok editörüyle. Eski journal_blocks kayıtları aşağıda kart olarak kalır. */
function JournalEditor({ day }: { day: DayKey }) {
  const page = useJournalPage(day), yazi = useGeriAl(page.data?.id ?? null);
  const pages = useAllPages();
  const projects = useProjects();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [fresh, setFresh] = useState(false);
  const tpls = useTemplatesFor('journal', ['page']);
  const [pick, setPick] = useState(false);
  async function start(t?: Template | null) {
    try {
      // şablon seçilmediyse varsayılan şablon (varsa) uygulanır
      const use = t === undefined ? tpls.all.find((x) => x.id === tpls.defId) : t;
      if (use) await applyJournal(use.content as PageSnap, day, formatLong(day)); else await ensureJournalPage(day, formatLong(day));
      setFresh(true); qc.invalidateQueries({ queryKey: ['pages'] }); qc.invalidateQueries({ queryKey: ['blocks'] });
    } catch (x) { toast.fail(x); }
  }
  const open = (id: string | null) => id && nav(pageHref(pages.data?.find((x) => x.id === id), projects.data));
  return (
    <div className="journal-editor">
      {page.data && <div className="row journal-acts"><Link className="btn btn-glass btn-sm" to={`/journal/${day}`}><Brush size={14} />Draw and write</Link><RecordMenu kind="page" id={page.data.id} title={formatLong(day)} icon="📔" href={`/day/${day}`} /></div>}
      {page.data && <TagPicker type="page" id={page.data.id} />}
      {page.data && <InkPreview pageId={page.data.id} />}
      {page.data ? <BlockEditor key={page.data.id} pageId={page.data.id} projectId={null} pages={pages.data ?? []} onOpenPage={open} autoStart={fresh} onOps={yazi.onOps} geri={yazi} />
        : !page.isLoading && (
          <div className="journal-start">
            <button type="button" className="block-empty" onClick={() => void start()}><StickyNote size={14} /> What’s on your mind today… click to start writing (type “/” for blocks)</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPick(true)}><LayoutTemplate size={13} />Start from a template</button>
            <SesDugme yazi className="btn btn-ghost btn-sm" boy={14} hedef={() => ({ k: 'gun', day })} />
            <YoldakiSesler f={(h) => h.k === 'gun' && h.day === day} />
          </div>)}
      {pick && <TemplatePicker kind="journal" extra={['page']} title="Start today from a template" blankLabel="Blank page" offerDefault onClose={() => setPick(false)} onBlank={() => start(null)} onPick={(t) => start(t)} />}
    </div>
  );
}

function Thumb({ file }: { file?: FileRec }) {
  const u = useSignedUrl(file?.storage_path);
  if (!file || !u.data) return null;
  return file.mime.startsWith('video/') ? <video src={u.data} muted playsInline preload="metadata" /> : <img src={u.data} alt={file.title} loading="lazy" />;
}

function Gallery({ items, fileMap, onResize, onDelete, onReorder }: {
  items: JournalBlock[]; fileMap: Map<string, FileRec>; onResize: (b: JournalBlock) => void; onDelete: (b: JournalBlock) => void; onReorder: (from: string, to: string) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  function down(e: RPE, id: string) {
    if ((e.target as HTMLElement).closest('button')) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY }; setDragId(id);
  }
  function move(e: RPE) {
    if (!dragId || !start.current) return;
    if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 6) return;
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((n) => (n as HTMLElement).dataset?.gid);
    setOverId((el as HTMLElement | undefined)?.dataset.gid ?? null);
  }
  function up() {
    if (dragId && overId && overId !== dragId) onReorder(dragId, overId);
    setDragId(null); setOverId(null); start.current = null;
  }
  return (
    <div className="gallery" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {items.map((b) => (
        <div key={b.id} data-gid={b.id} className={`gal-item zamanli ${b.size}${overId === b.id && dragId !== b.id ? ' drop-target' : ''}`} style={{ opacity: dragId === b.id && overId ? 0.5 : 1 }} onPointerDown={(e) => down(e, b.id)}>
          <Thumb file={b.file_id ? fileMap.get(b.file_id) : undefined} /><Zaman at={b.created_at} />
          <div className="tools">
            <button type="button" onClick={() => onResize(b)} title="Resize" aria-label="Resize"><Maximize2 size={12} /> {b.size.toUpperCase()}</button>
            <button type="button" onClick={() => onDelete(b)} title="Remove" aria-label="Remove"><Trash2 size={12} /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

function BlockCard({ b, file, onDelete }: { b: JournalBlock; file?: FileRec; onDelete: () => void }) {
  const u = useSignedUrl(file?.storage_path);
  const Icon = b.kind === 'note' ? StickyNote : b.kind === 'link' ? Link2 : b.kind === 'audio' ? Music : b.kind === 'video' ? Film : FileText;
  return (
    <div className="card block-card">
      <span className="ico"><Icon size={18} /></span>
      <div className="bd">
        {b.kind === 'note' && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{b.body}</p>}
        {b.kind === 'link' && b.url && (
          <a className="link-card" href={b.url} target="_blank" rel="noopener noreferrer">
            <div><b>{b.title}</b><div className="small muted">{new URL(b.url).hostname}</div></div><ExternalLink size={14} style={{ marginLeft: 'auto' }} />
          </a>
        )}
        {file && b.kind !== 'note' && b.kind !== 'link' && (
          <>
            <b>{file.title}</b><div className="small muted">{formatBytes(file.size)}</div>
            {b.kind === 'audio' && <DosyaCalar file={file} sil={false} />}
            {b.kind !== 'audio' && u.data && <a className="small" href={u.data} target="_blank" rel="noopener noreferrer">Open</a>}
          </>
        )}
      </div>
      <ConfirmButton label={<Trash2 size={14} />} className="btn btn-ghost icon-btn" confirmText="Remove?" onConfirm={onDelete} />
    </div>
  );
}
