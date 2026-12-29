// One-line task add (Daily plan, Tasks): type and press Enter; pick a priority with the coloured dots.
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useSaveTask } from '../lib/data';
import { PRIORITY_LABEL } from '../lib/types';
import { useToast } from './ui';

/** Priority is picked before adding. */
export function QuickAdd({ placeholder, fields }: { placeholder: string; fields: { due_date?: string } }) {
  const save = useSaveTask();
  const toast = useToast();
  const [v, setV] = useState('');
  const [pri, setPri] = useState<'urgent' | 'high' | 'medium' | 'low'>('medium');
  async function add() {
    const title = v.trim(); if (!title) return;
    try { await save.mutateAsync({ title, priority: pri, due_date: fields.due_date ?? null }); setV(''); } catch (x) { toast.fail(x); }
  }
  return (
    <div className="qadd">
      <Plus size={15} aria-hidden="true" />
      <input className="qadd-in" value={v} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void add(); } }} />
      <div className="qadd-pri" role="radiogroup" aria-label="Priority">
        {(['urgent', 'high', 'medium', 'low'] as const).map((p) => <button key={p} type="button" role="radio" aria-checked={pri === p} className={`qadd-p pr-${p}${pri === p ? ' on' : ''}`} title={PRIORITY_LABEL[p]} aria-label={PRIORITY_LABEL[p]} onClick={() => setPri(p)}><i className={`dot p-${p}`} /></button>)}
      </div>
      <button type="button" className="btn btn-primary btn-sm" disabled={!v.trim() || save.isPending} onClick={() => void add()}><Plus size={13} />Add</button>
    </div>
  );
}
