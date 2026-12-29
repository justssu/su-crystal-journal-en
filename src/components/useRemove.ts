// One place for "delete": soft delete (deleted_at → Trash) + a toast with Undo. Works for any table with deleted_at.
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useToast } from './ui';

const SKIP = new Set(['weather', 'holidays', 'look', 'look-gallery', 'profile']);

export function useRemove() {
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = () => qc.invalidateQueries({ predicate: (q) => !SKIP.has(String(q.queryKey[0])) });
  return async (table: string, id: string, label = 'Moved to trash') => {
    const { error } = await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (error) { toast.fail(error); return false; }
    void refresh();
    toast.ok(label, async () => {
      const r = await supabase.from(table).update({ deleted_at: null }).eq('id', id);
      if (r.error) toast.fail(r.error); else { void refresh(); toast.ok('Restored'); }
    });
    return true;
  };
}
