import { DbPage, DbToggle, useDbMode } from '../components/db/DbSwitch';
import { LayoutTemplate, CheckSquare, FolderInput, History, ListChecks, Sun, Plus, Trash2 } from 'lucide-react';
import { TemplatePicker } from '../components/TemplateUI';
import { rowFields } from '../lib/templates';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { enYeni } from '../su19/life';
import { useQueryClient } from '@tanstack/react-query';
import { DayPlan } from '../su19/DayPlan';
import { BulkBar } from '../components/BulkActions';
import { supabase } from '../lib/supabase';
import { STATUS_LABEL, type TaskStatus, PRIORITY_LABEL, PRIORITY_ORDER, type Task } from '../lib/types';
import { PageHead } from '../components/Shell';
import { useEditors } from '../components/Editors';
import { TaskRow } from '../components/TaskRow';
import { QuickAdd } from '../components/QuickAdd';
import { useNarrow } from '../lib/useNarrow';
import { ConfirmButton, Empty, useToast } from '../components/ui';
import { useProjects, useTasks } from '../lib/data';
import { addDays, dayKeyOf, todayKey } from '../lib/dates';
import { DragList, DragRow, SortPicker, sortList, useListPrefs, useReorder, type SortMode } from '../lib/listSort';

export default function TasksPage() {
  const [dbOn, toggleDb] = useDbMode('tasks');
  const narrow = useNarrow();
  const tasks = useTasks();
  const projects = useProjects();
  const { openTask } = useEditors();
  const [tpl, setTpl] = useState(false);
  const [q, setQ] = useState('');
  const [pri, setPri] = useState('');
  const [proj, setProj] = useState('');
  // "All tasks": everything ever written, done or not, the newest at the top
  const [sp, setSp] = useSearchParams(), hepsi = sp.get('view') === 'all', [kac, setKac] = useState(60);
  const hepsiDugme = <button type="button" className={`btn ${hepsi ? 'btn-primary' : 'btn-glass'}`} aria-pressed={hepsi} onClick={() => { setSel(new Set()); setKac(60); setSp(hepsi ? {} : { view: 'all' }, { replace: true }); }}>{hepsi ? <Sun size={15} /> : <History size={15} />}{hepsi ? 'Back to today' : 'All tasks'}</button>;
  const [showDone, setShowDone] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const lp = useListPrefs('tasks', 'date');
  const reorder = useReorder('tasks', [['tasks']]);
  const qc = useQueryClient();
  const toast = useToast();
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  async function bulk(patch: Record<string, unknown>, msg: string) {
    const ids = [...sel]; if (!ids.length) return;
    const { error } = await supabase.from('tasks').update(patch).in('id', ids);
    if (error) return toast.fail(error);
    ['tasks', 'cal', 'year', 'progress'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    toast.ok(`${ids.length} tasks ${msg}`); setSel(new Set());
  }
  const today = todayKey(), weekEnd = addDays(today, 7);
  const nowIso = new Date().toISOString().slice(0, 16); // to the minute, so the groups are not worked out again on every key press

  const groups = useMemo(() => {
    const list = (tasks.data ?? []).filter((t) =>
      (!q || t.title.toLocaleLowerCase('en').includes(q.toLocaleLowerCase('en'))) && (!pri || t.priority === pri) && (!proj || t.project_id === proj));
    const dayOf = (t: Task) => (t.starts_at ? dayKeyOf(t.starts_at) : t.due_date);
    const open = list.filter((t) => t.status !== 'done' && t.status !== 'cancelled');
    const mode: SortMode = lp.mode;
    const ordered = sortList(open, mode, { date: (t) => (t.starts_at ? t.starts_at : t.due_date), priority: (t) => PRIORITY_ORDER[t.priority], name: (t) => t.title });
    const rank = new Map(ordered.map((t, i) => [t.id, i]));
    const sort = (a: Task, b: Task) => rank.get(a.id)! - rank.get(b.id)!;
    const isOverdue = (t: Task) => (t.ends_at ? t.ends_at < nowIso : !!t.due_date && t.due_date < today);
    return {
      all: [...list].sort(enYeni),
      overdue: open.filter(isOverdue).sort(sort),
      today: open.filter((t) => !isOverdue(t) && dayOf(t) === today).sort(sort),
      week: open.filter((t) => !isOverdue(t) && dayOf(t) && dayOf(t)! > today && dayOf(t)! <= weekEnd).sort(sort),
      later: open.filter((t) => dayOf(t) && dayOf(t)! > weekEnd).sort(sort),
      undated: open.filter((t) => !dayOf(t)).sort(sort),
      done: list.filter((t) => t.status === 'done').sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')),
      cancelled: list.filter((t) => t.status === 'cancelled').slice(0, 30),
    };
  }, [tasks.data, q, pri, proj, today, weekEnd, nowIso, lp.mode]);

  const late = new Set(groups.overdue);
  const good = [...groups.overdue, ...groups.today];
  // plain functions, not components: a component made here would be a new one on every render and all its rows would be built again
  const row = (t: Task, tam?: boolean) => selecting
    ? <div key={t.id} className={`sel-row${sel.has(t.id) ? ' on' : ''}`}><input id={`sel-${t.id}`} type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} aria-label={`Select ${t.title}`} /><TaskRow task={t} overdue={late.has(t)} tam={tam} /></div>
    : tam ? <TaskRow key={t.id} task={t} tam /> : <DragRow key={t.id} id={t.id} enabled={lp.mode === 'manual' && !late.has(t)}><TaskRow task={t} overdue={late.has(t)} /></DragRow>;
  const rows = (list: Task[]) => (
    <DragList ids={list.map((t) => t.id)} enabled={lp.mode === 'manual' && !selecting} onMove={(a, b) => reorder(list.map((t) => t.id), a, b)}>
      <div className="task-list">{list.map((t) => row(t))}</div>
    </DragList>
  );
  const section = (title: string, list: Task[]) => list.length > 0 && (
    <section className="glass panel">
      <div className="panel-head"><h2>{title}</h2><span className="more">{list.length}</span></div>
      {rows(list)}
    </section>
  );
  const visible = hepsi ? groups.all.slice(0, kac) : [...groups.overdue, ...groups.today, ...groups.week, ...groups.later, ...groups.undated, ...(showDone ? [...groups.done, ...groups.cancelled] : [])];
  const nothing = !tasks.isLoading && !groups.overdue.length && !groups.today.length && !groups.week.length && !groups.later.length && !groups.undated.length;
  // a database table is hard to use on a phone: phones always get the clear task list
  if (dbOn && !narrow && !hepsi) return <DbPage title="Tasks" entity="task" toggle={toggleDb}>{hepsiDugme}</DbPage>;
  return (
    <>
      <PageHead title="Tasks" sub="Today first, the rest in its own time.">{hepsiDugme}{!narrow && !hepsi && <DbToggle on={false} toggle={toggleDb} />}
        <button type="button" className={`btn ${selecting ? 'btn-primary' : 'btn-glass'}`} aria-pressed={selecting} onClick={() => { setSelecting((x) => !x); setSel(new Set()); }}><ListChecks size={15} />Select</button>
        <button type="button" className="btn btn-glass" onClick={() => setTpl(true)}><LayoutTemplate size={15} />From template</button>
        <button type="button" className="btn btn-primary" onClick={() => openTask({ due_date: today })}><Plus size={15} />New task</button>
      </PageHead>
      {tpl && <TemplatePicker kind="task" title="New task from template" blankLabel="Blank task" onClose={() => setTpl(false)} onBlank={() => openTask({ due_date: today })} onPick={(t) => openTask({ ...rowFields(t), due_date: today } as never)} />}
      {selecting && (
        <BulkBar count={sel.size} total={visible.length} onAll={() => setSel(new Set(visible.map((t) => t.id)))} onClear={() => setSel(new Set())}>
          <label className="bulk-field"><CheckSquare size={13} /><select id="bulk-status" className="select" value="" disabled={!sel.size} onChange={(e) => { const v = e.target.value as TaskStatus; if (v) void bulk({ status: v, completed_at: v === 'done' ? new Date().toISOString() : null }, `set to “${STATUS_LABEL[v]}”`); }} aria-label="Change status"><option value="">Status…</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="bulk-field"><FolderInput size={13} /><select id="bulk-proj" className="select" value="" disabled={!sel.size} onChange={(e) => { const v = e.target.value; if (v) void bulk({ project_id: v === '-' ? null : v }, 'moved'); }} aria-label="Move to project"><option value="">Move to…</option><option value="-">No project</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
          <ConfirmButton className="btn btn-ghost btn-sm" label={<><Trash2 size={13} />Delete</>} confirmText={`Move ${sel.size} tasks to trash?`} onConfirm={() => bulk({ deleted_at: new Date().toISOString() }, 'moved to trash')} />
        </BulkBar>
      )}
      {tasks.isLoading && <p className="muted">Loading…</p>}
      {!hepsi && <div className="isler">
          <div className="sutun">
            <section className="glass panel iyi">
              <div className="panel-head"><h2>Good for today</h2></div>
              {good.length === 0 ? <Empty title={nothing ? 'The list is empty' : 'Today is clear'}>Start by adding a new task.</Empty> : rows(good)}
              <QuickAdd placeholder="Add a task…" fields={{ due_date: today }} />
              {good.length > 0 && <p className="small muted top">{`${good.length} ${good.length === 1 ? 'task' : 'tasks'}`}</p>}
            </section>
            {section('This Week', groups.week)}
            {section('No date', groups.undated)}
          </div>
          <div className="sutun">
            <DayPlan day={today} />
            {section('Later', groups.later)}
          </div>
        </div>}
      <div className="glass panel tasks-filter" style={{ padding: 14, marginBottom: hepsi ? 14 : undefined }}>
        <div className="row">
          <input id="tq" className="input" style={{ flex: '1 1 200px', width: 'auto' }} placeholder="Search tasks…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select id="tpri" className="select" style={{ width: 'auto' }} value={pri} onChange={(e) => setPri(e.target.value)}><option value="">All priorities</option>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select id="tproj" className="select" style={{ width: 'auto' }} value={proj} onChange={(e) => setProj(e.target.value)}><option value="">All projects</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
          {!hepsi && <><SortPicker id="tsort" mode={lp.mode} onChange={lp.setMode} />
          <label className="row small" style={{ gap: 6, cursor: 'pointer' }}><input id="tdone" type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />Show completed</label></>}
        </div>
      </div>
      {hepsi && !tasks.isLoading && (
        <section className="glass panel">
          <div className="panel-head"><h2>All tasks</h2><span className="more no-i18n">{groups.all.filter((t) => t.status === 'done').length} / {groups.all.length}</span></div>
          <p className="small muted">Everything you wrote, done or not. The newest is at the top.</p>
          {!groups.all.length ? <Empty title="Nothing found">Try fewer words or another filter.</Empty> : <div className="task-list">{visible.map((t) => row(t, true))}</div>}
          {groups.all.length > kac && <button type="button" className="btn btn-glass top" onClick={() => setKac((k) => k + 60)}><Plus size={15} />Show older ones</button>}
        </section>
      )}
      {!hepsi && showDone && section('Completed', groups.done)}
      {!hepsi && showDone && section('Cancelled', groups.cancelled)}
    </>
  );
}
