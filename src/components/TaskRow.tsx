import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Repeat, CalendarClock, X, ArrowRight, CalendarDays, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { useCompleteTask, usePostponeTask, useSaveTask, useProjects, useTasks } from '../lib/data';
import { addDays, dayKeyOf, formatRelative, hhmm, minutesOf, todayKey, toInstant } from '../lib/dates';
import { PRIORITY_LABEL, type Task } from '../lib/types';
import { useEditors } from './Editors';
import { useToast } from './ui';
import { useRemove } from './useRemove';
import { Subtasks } from './Subtasks';
import { renkOfTask } from '../su19/life';
import { useDil } from '../su19/dil';

const TAM = { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short' } as const;

export function TaskRow({ task, overdue, tam }: { task: Task; overdue?: boolean; /** every date with its hour, and done or not */ tam?: boolean }) {
  const { openTask } = useEditors(), L = useDil();
  const an = (iso: string, saat = true) => new Date(iso).toLocaleString(L('en-GB', 'tr-TR'), { ...TAM, ...(dayKeyOf(iso).slice(0, 4) !== todayKey().slice(0, 4) ? { year: 'numeric' } : {}), ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) } as Intl.DateTimeFormatOptions);
  const complete = useCompleteTask();
  const postpone = usePostponeTask();
  const save = useSaveTask();
  const toast = useToast();
  const projects = useProjects();
  const project = projects.data?.find((p) => p.id === task.project_id);
  const all = useTasks();
  const remove = useRemove();
  const [open, setOpen] = useState(false);
  const subs = (all.data ?? []).filter((t) => t.parent_task_id === task.id && t.status !== 'cancelled');
  const done = task.status === 'done';
  const day = task.starts_at ? dayKeyOf(task.starts_at) : task.due_date;

  /** Overdue görevi aynı saatle başka bir güne taşır. */
  async function moveTo(target: string) {
    const s = task.starts_at ? minutesOf(task.starts_at) : null;
    const e = task.ends_at ? minutesOf(task.ends_at) : null;
    try {
      await postpone.mutateAsync({
        id: task.id, due_date: target,
        starts_at: s != null ? toInstant(target, s) : null,
        ends_at: s != null ? toInstant(target, e != null && e > s ? e : s + 60) : null,
      });
      toast.ok(`Task moved to ${formatRelative(target)}`);
    } catch (x) { toast.fail(x); }
  }

  return (
    <div className={`task-row${done ? ' done' : ''}${overdue ? ' overdue' : ''}`} data-r={renkOfTask(task, projects.data)} onClick={() => openTask(task)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openTask(task)}>
      <button type="button" className={`check${done ? ' on' : ''}`} aria-pressed={done} aria-label={done ? 'Mark as not done' : 'Complete'}
        onClick={async (e) => { e.stopPropagation(); try { await complete.mutateAsync({ id: task.id, done: !done }); if (!done) toast.ok(task.rrule ? 'Done, next occurrence added' : 'Completed'); } catch (x) { toast.fail(x); } }} />
      <div className="t">
        <b>{task.title}</b>
        <div className="meta">
          {!(tam && task.priority === 'medium') && <span className={`tr-tag pr-${task.priority}`}><i className={`dot p-${task.priority}`} />{PRIORITY_LABEL[task.priority]}</span>}
          {day && !tam && <span>{formatRelative(day)}{task.starts_at ? ` · ${hhmm(minutesOf(task.starts_at))}` : ''}</span>}
          {project && <Link className="chip" to={`/projects/${project.slug}`} onClick={(e) => e.stopPropagation()} style={{ padding: '1px 8px', textDecoration: 'none' }}><i className="dot" style={{ background: project.color }} />{project.title}</Link>}
          {task.category && <span className="tr-tag cat">{task.category}</span>}
          {!task.parent_task_id && !(tam && !subs.length) && (
            <button type="button" className="tr-subs" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
              {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}{subs.length > 0 ? `${subs.filter((s) => s.status === 'done').length}/${subs.length} subtasks` : 'Subtasks'}
            </button>
          )}
          {task.rrule && <Repeat size={12} aria-label="Recurring" />}
          {task.postpone_count > 0 && <span title="Times postponed">↻ {task.postpone_count} times postponed</span>}
        </div>
        {tam && <p className="tr-tam no-i18n">
          <b data-ok={done || undefined}>{done ? L('Done', 'Yapıldı') : task.status === 'cancelled' ? L('Cancelled', 'İptal edildi') : L('Not done', 'Yapılmadı')}{done && task.completed_at ? ` · ${an(task.completed_at)}` : ''}</b>
          <span>{L('Written', 'Yazıldı')} · {an(task.created_at)}</span>
          {day && <span>{L('Planned for', 'Planlanan')} · {task.starts_at ? an(task.starts_at) : an(`${day}T12:00:00+03:00`, false)}</span>}
        </p>}
        {task.description && <p className="tr-desc">{task.description.replace(/[*_~={}|#>`]/g, '').slice(0, 160)}</p>}
        {open && <Subtasks parent={task} compact />}
        {overdue && (
          <div className="acts tr-acts" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn btn-glass btn-xs" onClick={() => moveTo(todayKey())} title="Move to today"><ArrowRight size={12} />Today</button>
            <button type="button" className="btn btn-glass btn-xs" onClick={() => moveTo(addDays(todayKey(), 1))} title="Postpone to tomorrow"><CalendarClock size={12} />Tomorrow</button>
            <button type="button" className="btn btn-ghost btn-xs icon-only" onClick={() => openTask(task)} aria-label="Reschedule" title="Reschedule"><CalendarDays size={13} /></button>
            <button type="button" className="btn btn-ghost btn-xs icon-only" aria-label="Cancel task" title="Cancel task" onClick={async () => { try { await save.mutateAsync({ id: task.id, title: task.title, status: 'cancelled' }); toast.ok('Task cancelled'); } catch (x) { toast.fail(x); } }}><X size={13} /></button>
          </div>
        )}
      </div>
      <button type="button" className="tr-del" aria-label={`Delete ${task.title}`} title="Delete (moves to Trash)" onClick={(e) => { e.stopPropagation(); void remove('tasks', task.id, 'Task deleted'); }}><Trash2 size={15} /></button>
    </div>
  );
}
