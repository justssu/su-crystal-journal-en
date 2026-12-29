// Ticking a repeat: today's copy is finished (or taken back); the database makes the next one.
import { useRef } from 'react';
import { useToast } from '../components/ui';
import { useCompleteTask } from '../lib/data';
import type { Repeat } from '../lib/repeats';
import { play } from './sound';

export function useTickRepeat() {
  const complete = useCompleteTask(), toast = useToast(), busy = useRef(new Set<string>());
  return async (r: Repeat) => {
    if (r.state === 'later' || busy.current.has(r.id)) return; // two quick taps are one tick
    const done = r.state === 'done'; busy.current.add(r.id); play(done ? 'drop' : 'complete');
    try { await complete.mutateAsync({ id: (done ? r.done! : r.task).id, done: !done }); } catch (x) { toast.fail(x); } finally { busy.current.delete(r.id); }
  };
}
