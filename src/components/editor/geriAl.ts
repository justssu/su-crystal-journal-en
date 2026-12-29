// Undo / redo of everything done to the blocks of one page (writing, moving, deleting). The page view and the journal share it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRef, type Op } from './BlockEditor';

export function useGeriAl(pageId: string | null, /** called for every step she makes herself */ yeni?: () => void) {
  const undo = useRef<Op[][]>([]), redo = useRef<Op[][]>([]), applying = useRef(false), [, bump] = useState(0), haber = useRef(yeni); haber.current = yeni;
  useEffect(() => { undo.current = []; redo.current = []; bump((x) => x + 1); }, [pageId]);
  const onOps = useCallback((ops: Op[]) => {
    if (applying.current) return;
    undo.current.push(ops); if (undo.current.length > 100) undo.current.shift();
    redo.current = []; bump((x) => x + 1); haber.current?.();
  }, []);
  const step = useCallback(async (dir: 'undo' | 'redo') => {
    const api = pageId ? apiRef.get(pageId) : null; if (!api || applying.current) return;
    await api.flush();
    const from = dir === 'undo' ? undo.current : redo.current, to = dir === 'undo' ? redo.current : undo.current;
    const ops = from.pop(); if (!ops) return;
    applying.current = true;
    try { for (const o of dir === 'undo' ? [...ops].reverse() : ops) { const id = (o.after ?? o.before)!.id; await api.applyVersion(id, dir === 'undo' ? o.before : o.after); } } finally { applying.current = false; }
    to.push(ops); bump((x) => x + 1);
  }, [pageId]);
  return { onOps, step, canUndo: undo.current.length > 0, canRedo: redo.current.length > 0 };
}
