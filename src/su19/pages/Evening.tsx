// Evening: the day as one long stroke, what moves to tomorrow, one sentence, a signature. Closing is a choice, never a duty.
import { useTaslak } from '../../lib/yazi';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Clock, Moon, RotateCcw } from 'lucide-react';
import { useToast } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { ensureJournalPage, useCalendarRange, useJournalPage, usePostponeTask, useProfile, useProjects, useTasks } from '../../lib/data';
import { addDays, dayKeyOf, formatLong, formatRelative, todayKey } from '../../lib/dates';
import { usePrefsWriter } from '../../lib/ui';
import { Akis } from '../parts';
import { InkBoard, useInk, type Ink } from '../ink';
import { renkOf, type Renk } from '../pal';
import { renkOfTask, renkOfText } from '../life';
import { play } from '../sound';
import { NightBack, useNight } from '../night';

const AD: Record<string, string> = { atolye: 'blue', ev: 'turquoise', beden: 'green', insan: 'amber', is: 'red', ogren: 'violet', gul: 'pink' };
export default function Evening() {
  useNight(); const today = todayKey(), nav = useNavigate(), qc = useQueryClient(), toast = useToast(), tasks = useTasks(), projects = useProjects(), cal = useCalendarRange(today, today), postpone = usePostponeTask(), ui = useProfile().data?.ui_prefs ?? {}, write = usePrefsWriter(), jp = useJournalPage(today);
  const done = useMemo(() => (tasks.data ?? []).filter((t) => t.completed_at && dayKeyOf(t.completed_at) === today).sort((a, b) => a.completed_at!.localeCompare(b.completed_at!)), [tasks.data, today]);
  const marks = useMemo<Renk[]>(() => [...done.map((t) => renkOfTask(t, projects.data)), ...(cal.data?.events ?? []).map((e) => renkOfText(e.title) ?? renkOf(e.title))], [done, cal.data, projects.data]);
  const rest = (tasks.data ?? []).filter((t) => ['todo', 'doing', 'postponed'].includes(t.status) && (t.starts_at ? dayKeyOf(t.starts_at) : t.due_date) === today).slice(0, 5);
  const pal = useMemo<Renk[]>(() => { const u = marks.filter((r, i) => r !== marks[i - 1]).slice(0, 6); return u.length > 1 ? u : u.length ? [u[0], u[0], 'ev'] : ['krom', 'krom']; }, [marks]), top = useMemo(() => { const n = new Map<Renk, number>(); marks.forEach((r) => n.set(r, (n.get(r) ?? 0) + 1)); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; }, [marks]);
  const [text, setText] = useTaslak(`aksam:${today}`), [busy, setBusy] = useState(false); useEffect(() => { if (ui.evening?.day === today) setText((t) => t || ui.evening!.text); }, [ui.evening?.day, today]); // eslint-disable-line react-hooks/exhaustive-deps
  // the signature is drawn on a small card and then goes to the foot of today's journal page
  const [sign, setSign] = useState<Ink[]>([]); const noPage = useCallback(async () => 'x', []); const card = useInk(null, noPage); const board = { ...card, list: sign, change: (l: Ink[]) => setSign(l), undo: () => setSign((s) => s.slice(0, -1)), canUndo: sign.length > 0 };
  async function move(id: string) { const t = rest.find((x) => x.id === id)!; const sh = (x: string | null) => (x ? new Date(Date.parse(x) + 864e5).toISOString() : null); try { await postpone.mutateAsync({ id, starts_at: sh(t.starts_at), ends_at: sh(t.ends_at), due_date: addDays(t.due_date ?? today, 1) }); play('whoosh'); } catch (x) { toast.fail(x); } }
  async function close() {
    setBusy(true);
    try {
      const v = text.trim();
      if (v || sign.length) {
        const page = jp.data ?? (await ensureJournalPage(today, formatLong(today))); const { data } = await supabase.from('page_blocks').select('id,position,type,content').eq('page_id', page.id).order('position'); const last = Math.floor(data?.at(-1)?.position ?? 0) + 1;
        if (v && !(ui.evening?.day === today && ui.evening.text === v)) { const { error } = await supabase.from('page_blocks').insert({ page_id: page.id, type: 'quote', content: { text: v }, position: last }); if (error) throw error; }
        if (sign.length) { const ink = data?.find((b) => b.content?.ink), old = (ink?.content?.strokes ?? []) as Ink[], base = Math.max(380, ...old.flatMap((i) => i.p.map((q) => q[1] + 40))), all = [...old, ...sign.map((i) => ({ ...i, s: i.s * 0.4, p: i.p.map((q) => [620 + q[0] * 0.34, base + q[1] * 0.34, q[2]] as [number, number, number]) }))]; const { error } = await supabase.from('page_blocks').upsert({ id: ink?.id ?? crypto.randomUUID(), page_id: page.id, type: 'drawing', position: 0, content: { ink: true, strokes: all, w: 1000, h: Math.round(base + 200), ...(ink ? { v: ink.content.v } : { v: 2 }) } }, { onConflict: 'id' }); if (error) throw error; }
        qc.invalidateQueries({ queryKey: ['blocks'] }); qc.invalidateQueries({ queryKey: ['pages'] });
        if (v) write((u) => ({ ...u, evening: { day: today, text: v } }), false); setText('');
      }
      play('complete'); toast.ok('Good night ✦'); nav('/');
    } catch (x) { toast.fail(x); setBusy(false); }
  }
  return (
    <div className="aksam">
      <NightBack onClick={() => nav('/')}>Home</NightBack>
      <header><h1>{'Today is complete.'}</h1><p>{marks.length ? `${marks.length} marks today` : 'A quiet day is part of the picture too.'}{top && marks.length > 1 && <span>{`. Mostly ${AD[top]}`}.</span>}</p></header>
      <Akis pal={marks.length ? pal : ['gece', 'atolye', 'ogren']} v={1} t={marks.length ? 54 : 20} amp={36} glass={false} seed={9} />
      <div className="aksam-g">
        <section className="glass panel"><div className="panel-head"><h2>Left for tomorrow</h2><span className="small">{rest.length || ''}</span></div>
          {rest.map((t) => <div key={t.id} className="kalan"><span><b className="no-i18n">{t.title}</b><small>{formatRelative(t.due_date ?? today)}</small></span><button type="button" className="btn btn-glass btn-sm" onClick={() => void move(t.id)}><Moon size={14} />To tomorrow</button></div>)}
          <p className="small muted">{rest.length ? 'You can also let them be. Empty space is part of the painting.' : 'Nothing is waiting. The evening is yours.'}</p></section>
        <section className="glass panel"><div className="panel-head"><h2>Today in one sentence</h2></div><textarea className="tek" rows={3} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write one sentence…" aria-label="Today in one sentence" /><p className="small muted">You will see this first tomorrow morning.</p></section>
        <section className="glass panel imza"><div className="panel-head"><h2>Sign the day</h2>{sign.length > 0 && <button type="button" className="icon-only" aria-label="Start again" onClick={() => setSign([])}><RotateCcw size={15} /></button>}</div><InkBoard ink={board} tool="brush" renk={top ?? 'insan'} size={15} /><p className="small muted">Draw with your finger or mouse</p></section>
      </div>
      <div className="row aksam-s"><button type="button" className="btn btn-glass" onClick={() => nav('/')}><Clock size={15} />Later</button><button type="button" className="btn krom" disabled={busy} onClick={() => void close()}><CheckCheck size={16} />Close the day</button></div>
    </div>
  );
}
