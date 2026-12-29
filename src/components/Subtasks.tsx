// Subtasks of a task: tick, rename in place (click the text), delete (with Undo), add. Used in the task editor and inline under task rows.
import { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCompleteTask, useSaveTask, useTasks } from '../lib/data';
import type { Task } from '../lib/types';
import { useRemove } from './useRemove';
import { useToast } from './ui';

function useSubtasks(id?: string | null) {
  const all = useTasks();
  return id ? (all.data ?? []).filter((t) => t.parent_task_id === id && t.status !== 'cancelled') : [];
}

export function Subtasks({ parent, compact }: { parent: Pick<Task, 'id' | 'project_id' | 'priority'>; compact?: boolean }) {
  const subs = useSubtasks(parent.id);
  const save = useSaveTask();
  const complete = useCompleteTask();
  const remove = useRemove();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [add, setAdd] = useState('');

  async function rename(s: Task) {
    const v = text.trim();
    setEditing(null);
    if (!v || v === s.title) return;
    try { await save.mutateAsync({ id: s.id, title: v }); } catch (x) { toast.fail(x); }
  }
  async function create() {
    const v = add.trim(); if (!v) return;
    try { await save.mutateAsync({ title: v, parent_task_id: parent.id, project_id: parent.project_id ?? null, priority: parent.priority }); setAdd(''); } catch (x) { toast.fail(x); }
  }
  const done = subs.filter((s) => s.status === 'done').length;
  return (
    <div className={`subs${compact ? ' compact' : ''}`} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {!compact && <b className="small subs-h">Subtasks {subs.length > 0 && <span className="muted">· {done}/{subs.length}</span>}</b>}
      {subs.length > 0 && <div className="subs-bar" aria-hidden="true"><i style={{ width: `${(done / subs.length) * 100}%` }} /></div>}
      {subs.map((s) => (
        <div key={s.id} className={`sub-row${s.status === 'done' ? ' done' : ''}`}>
          <button type="button" className={`sub-check${s.status === 'done' ? ' on' : ''}`} aria-label={s.status === 'done' ? 'Mark as not done' : 'Complete subtask'}
            onClick={() => complete.mutate({ id: s.id, done: s.status !== 'done' })}>{s.status === 'done' && <Check size={11} strokeWidth={3} />}</button>
          {editing === s.id
            ? <input className="sub-input" autoFocus value={text} aria-label="Subtask title" onChange={(e) => setText(e.target.value)} onBlur={() => rename(s)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') setEditing(null); }} />
            : <button type="button" className="sub-t" title="Click to edit" onClick={() => { setEditing(s.id); setText(s.title); }}>{s.title}</button>}
          <button type="button" className="sub-btn" aria-label={`Edit ${s.title}`} title="Edit" onClick={() => { setEditing(s.id); setText(s.title); }}><Pencil size={12} /></button>
          <button type="button" className="sub-btn del" aria-label={`Delete ${s.title}`} title="Delete" onClick={() => void remove('tasks', s.id, 'Subtask deleted')}><Trash2 size={12} /></button>
        </div>
      ))}
      <div className="sub-add">
        <Plus size={13} aria-hidden="true" />
        <input className="sub-input" value={add} placeholder="Add subtask" aria-label="Add subtask" onChange={(e) => setAdd(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void create(); } }} />
        {add.trim() && <button type="button" className="sub-btn" aria-label="Add" onClick={() => void create()}><Check size={13} /></button>}
      </div>
    </div>
  );
}
