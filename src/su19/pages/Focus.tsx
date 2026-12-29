// Focus: one task, a ring of paint that grows with the time, big chrome numbers, a quiet room.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlarmClockPlus, Check, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useToast } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { useCompleteTask, useProjects, useTasks } from '../../lib/data';
import { todayKey } from '../../lib/dates';
import { getPref, setPref } from '../../lib/prefs';
import { Damla, Paint } from '../parts';
import { ambient, play, type Room } from '../sound';
import { NightBack, useNight } from '../night';
import { renkOfTask } from '../life';
import { arc, type Stroke } from '../signs';
import type { Renk } from '../pal';

type Run = { task: string | null; total: number; left: number; end: number | null };
const KEY = 'focus19', ROOMS: [Room, string][] = [['rain', 'Rain'], ['deep', 'Deep water'], ['studio', 'Studio'], ['none', 'Silent']];
const load = (): Run | null => { try { return JSON.parse(getPref(KEY, '')) as Run; } catch { return null; } };
const PAIR: Partial<Record<Renk, Renk[]>> = { insan: ['is', 'insan', 'ogren'], is: ['is', 'insan', 'gul'], atolye: ['ev', 'atolye', 'ogren'], beden: ['insan', 'beden', 'ev'], ev: ['beden', 'ev', 'atolye'], ogren: ['gul', 'ogren', 'atolye'] };
/** the paint's way: its radius on a 500 board, and the share of the ring that is painted at the start */
const CAP = 187, BAS = 0.16;
export default function Focus() {
  useNight(); const [sp, setSp] = useSearchParams(), nav = useNavigate(), tasks = useTasks(), projects = useProjects(), complete = useCompleteTask(), toast = useToast(), qc = useQueryClient(), today = todayKey();
  const open = useMemo(() => (tasks.data ?? []).filter((t) => ['todo', 'doing', 'postponed'].includes(t.status) && (!t.due_date || t.due_date <= today)).sort((a, b) => (b.due_date ?? '').localeCompare(a.due_date ?? '')).slice(0, 40), [tasks.data, today]);
  const want = sp.get('task'); const [run, setRun] = useState<Run>(() => { const o = load(); return o && (!want || o.task === want) && (o.end ? o.end > Date.now() - 36e5 : o.left > 0) ? o : { task: want, total: 1500, left: 1500, end: null }; });
  const t = tasks.data?.find((x) => x.id === run.task), [, tick] = useState(0), [room, setRoom] = useState<Room>('none'), [cap, setCap] = useState(''), fired = useRef(false);
  useEffect(() => setPref(KEY, JSON.stringify(run)), [run]);
  useEffect(() => { if (!run.end) return; const i = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(i); }, [run.end]);
  useEffect(() => () => ambient('none'), []);
  const left = run.end ? Math.max(0, (run.end - Date.now()) / 1000) : run.left, spent = run.total - left, over = left <= 0;
  useEffect(() => { if (over && run.end && !fired.current) { fired.current = true; play('notify'); document.title = '✓'; } if (!over) fired.current = false; }, [over, run.end]);
  const go = () => { setRun((r) => (r.end ? { ...r, left, end: null } : { ...r, end: Date.now() + (r.left <= 0 ? r.total : r.left) * 1000, left: r.left <= 0 ? r.total : r.left })); play(run.end ? 'off' : 'on'); if (run.end) ambient('none'); else ambient(room); };
  const more = () => { setRun((r) => ({ ...r, total: r.total + 600, left: left + 600, end: r.end ? Math.max(r.end, Date.now()) + 600e3 : null })); play('drop'); };
  const choose = (id: string) => { setRun({ task: id || null, total: 25 * 60, left: 25 * 60, end: null }); setSp(id ? { task: id } : {}, { replace: true }); };
  // the brush has already begun: a stretch of wet paint lies in the ring from the first moment (owner), the time paints the rest
  const v = Math.round((BAS + (1 - BAS) * Math.max(0, Math.min(1, spent / run.total))) * 360) / 360, r = t ? renkOfTask(t, projects.data) : 'insan';
  const ring = useMemo<Stroke[]>(() => { const a0 = -Math.PI / 2 + 0.04, a1 = -Math.PI / 2 + 0.1 + (Math.PI * 2 - 0.26) * v; return [{ p: arc(250, 250, CAP, a0, a1, 23, Math.max(8, Math.round(54 * v))), pal: PAIR[r] ?? [r], seed: 7, shadow: 0.4, blur: 14, head: 0, tail: 22, sat: 1.15 }, { p: arc(250, 250, CAP, -Math.PI / 2 - 0.15, -Math.PI / 2 + 0.17, 25, 6), pal: ['krom'], m: 1, seed: 2, shadow: 0.4, blur: 8, head: 4, tail: 4 }]; }, [v, r]);
  const m = Math.floor(left / 60), s = Math.floor(left % 60), mins = Math.floor(spent / 60), tip = -90 + 5.7 + 345 * v + 2;
  async function keep() { const x = cap.trim(); if (!x) return; const { error } = await supabase.from('inbox_items').insert({ kind: 'text', text: x, source: 'quick' }); if (error) return toast.fail(error); setCap(''); play('drop'); qc.invalidateQueries({ queryKey: ['inbox'] }); toast.ok('Kept for later'); }
  const leave = () => { ambient('none'); setPref(KEY, ''); nav('/'); };
  return (
    <div className="odak">
      <NightBack onClick={leave}>Finish and go back</NightBack>
      <section className="glass panel odak-not"><h2>Did something come to mind?</h2><p className="small muted">Drop it here, look at it later.</p><form onSubmit={(e) => { e.preventDefault(); void keep(); }}><input className="input" value={cap} onChange={(e) => setCap(e.target.value)} aria-label="Did something come to mind?" placeholder="A thought…" /></form></section>
      <div className="odak-orta">
        <div className="halka-b"><span className="halka-c" />
          <Paint strokes={ring} w={500} h={500} style={{ position: 'absolute', inset: 0 }} label={`${Math.round(v * 100)}%`} />
          <svg className="firca" viewBox="0 0 500 500" aria-hidden="true"><defs><linearGradient id="fk" x1="0" x2="1"><stop offset="0" stopColor="#6b6f80" /><stop offset=".4" stopColor="#fff" /><stop offset="1" stopColor="#565a6c" /></linearGradient></defs><g transform={`rotate(${tip} 250 250) translate(${250 + CAP} 250) rotate(${-tip - 24})`}><path d="M-5,-6 C-7,-20 -4,-30 0,-36 C4,-30 7,-20 5,-6 C3,2 -3,2 -5,-6Z" fill="var(--p1)" transform="scale(1,-1) translate(0,8)" /><path d="M-6,-8 L-7,-34 L7,-34 L6,-8Z" fill="url(#fk)" /><path d="M-6.5,-34 L-2,-168 Q0,-176 2,-168 L6.5,-34Z" fill="url(#fk)" /></g></svg>
          <div className="odak-ic"><span className={`odak-is${(t?.title.length ?? 0) > 26 ? ' uzun' : ''}`}>{t ? <span className="no-i18n">{t.title}</span> : 'What will you paint now?'}</span><b className="rakam no-i18n" aria-live="off">{`${String(m).padStart(2, '0')}.${String(s).padStart(2, '0')}`}</b><small>{over ? 'Time is up. Well done.' : run.end || mins ? `${mins} minutes of painting` : `${Math.round(run.total / 60)} minutes`}</small></div>
        </div>
        <div className="row odak-d">
          {over && t ? <button type="button" className="btn krom" onClick={async () => { try { await complete.mutateAsync({ id: t.id, done: true }); leave(); } catch (x) { toast.fail(x); } }}><Check size={16} />It’s done</button> : <button type="button" className="btn krom" data-snd="none" onClick={go}>{run.end ? <><Pause size={16} />Pause</> : <><Play size={16} />Begin</>}</button>}
          <button type="button" className="btn krom" data-snd="none" onClick={more}><AlarmClockPlus size={16} />10 more minutes</button>
          {t && !over && <Damla on={false} size={44} label="Complete" onClick={async () => { try { await complete.mutateAsync({ id: t.id, done: true }); leave(); } catch (x) { toast.fail(x); } }} />}
        </div>
        {!run.end && <select className="select odak-sec no-i18n" value={run.task ?? ''} onChange={(e) => choose(e.target.value)} aria-label="Choose a task"><option value="">{'—'}</option>{t && !open.includes(t) && <option value={t.id}>{t.title}</option>}{open.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>}
      </div>
      <section className="glass panel odak-ses"><h2>Sound</h2>{ROOMS.map(([k, l]) => <button type="button" key={k} className={`btn ${room === k ? 'btn-primary' : 'btn-glass'}`} aria-pressed={room === k} onClick={() => { setRoom(k); setTimeout(() => ambient(k), 30); }}>{k === 'none' ? <VolumeX size={15} /> : <Volume2 size={15} />}{l}</button>)}</section>
    </div>
  );
}
