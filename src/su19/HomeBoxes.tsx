import { smallPhoto } from '../lib/smallPhoto';
// Boxes of the Home page in the Su19 look. All of them show the owner's own data.
import { Zaman } from '../components/Zaman';
import { KayanListe } from '../components/KayanListe';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronRight, Play, Plus, Shuffle } from 'lucide-react';
import { ensureJournalDay, useCompleteTask, useFiles, useJournal, useOppDates, useOpportunities, useOverdue, useProjects, useTasks } from '../lib/data';
import { addDays, formatShort, formatRelative, MONTHS, todayKey } from '../lib/dates';
import { supabase } from '../lib/supabase';
import { OPEN_STATUSES, PRIORITY_ORDER, type FileRec, type Task } from '../lib/types';
import { getPref, setPref } from '../lib/prefs';
import { repeatsOf } from '../lib/repeats';
import { useTickRepeat } from './tekrar';
import { useNftEnabled, useNfts } from '../lib/nft';
import { useEditors } from '../components/Editors';
import { useToast } from '../components/ui';
import { monthKind, monthPaint, monthSeed, renkOfTask } from './life';
import { INKC, type Renk } from './pal';
import { Dab, Damla, Tablo } from './parts';
import { play } from './sound';

/** "What should I do now?": one suggestion, what is late or due first. */
export function NowBox({ title }: { title: string }) {
  const today = todayKey(), nav = useNavigate();
  const overdue = useOverdue(), dates = useOppDates(), opps = useOpportunities(), tasks = useTasks(), projects = useProjects(), j = useJournal(today);
  const complete = useCompleteTask(), toast = useToast(), { openTask } = useEditors();
  const skipKey = `now-skip:${today}`;
  const [skip, setSkip] = useState<string[]>(() => { try { return JSON.parse(getPref(skipKey, '[]')); } catch { return []; } });
  const [spin, setSpin] = useState(0);
  type S = { id: string; title: string; sub: string; task?: Task; href?: string; late?: boolean };
  const cands: S[] = [];
  (overdue.data ?? []).forEach((t) => cands.push({ id: t.id, title: t.title, sub: `Was planned for ${t.due_date ? formatShort(t.due_date) : 'earlier'}`, task: t, late: true }));
  (dates.data ?? []).filter((d) => d.kind === 'deadline' && d.day >= today && d.day <= addDays(today, 3)).sort((a, b) => a.day.localeCompare(b.day)).forEach((d) => {
    const o = opps.data?.find((x) => x.id === d.opportunity_id);
    if (o && !['submitted', 'awaiting', 'accepted', 'rejected', 'exhibiting', 'completed', 'withdrawn'].includes(o.status)) cands.push({ id: d.id, title: o.title, sub: `Application deadline ${formatShort(d.day)}`, href: `/opportunities/${o.id}`, late: true });
  });
  if (j.data?.day?.goal) cands.push({ id: `goal-${today}`, title: j.data.day.goal, sub: 'Your goal for today', href: `/day/${today}` });
  (tasks.data ?? []).filter((t) => OPEN_STATUSES.includes(t.status) && !cands.some((c) => c.id === t.id)).sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.due_date ?? '9').localeCompare(b.due_date ?? '9'))
    .slice(0, 40).forEach((t) => cands.push({ id: t.id, title: t.title, sub: t.due_date ? `Planned for ${formatRelative(t.due_date)}` : 'No date', task: t }));
  const s = cands.find((c) => !skip.includes(c.id));
  const renk: Renk = s?.task ? renkOfTask(s.task, projects.data) : 'is';
  const other = () => { if (!s) return; const n = [...skip, s.id]; const left = cands.length - n.length; setSkip(left > 0 ? n : []); setPref(skipKey, JSON.stringify(left > 0 ? n : [])); setSpin((x) => x + 2.2); play('whoosh'); };
  const done = async () => { if (!s?.task) return other(); try { await complete.mutateAsync({ id: s.task.id, done: true }); toast.ok('Done ✓'); setSpin((x) => x + 3); } catch (x) { toast.fail(x); } };
  return (
    <section className="glass panel now-box" data-r={renk}>
      <div className="panel-head"><h2>{title}</h2></div>
      {!s ? <div className="now-in"><button type="button" className="now-ball" data-g="sphere" aria-label="Nothing urgent" onClick={() => { setSkip([]); setPref(skipKey, '[]'); }} /><div className="now-tx"><b className="now-title">A free moment</b><span className="now-sub">Nothing urgent. Enjoy creating.</span></div></div> : (
        <>
          <div className="now-in">
            <button type="button" className="now-ball" data-g="sphere" data-turn={spin} aria-label="Suggest something else" title="Suggest something else" onClick={other} />
            <div className="now-t"><div className="now-tx">
              {s.href ? <Link to={s.href} className="now-title" style={{ color: INKC[renk] }}>{s.title}</Link> : <button type="button" className="now-title" style={{ color: INKC[renk] }} onClick={() => s.task && openTask(s.task)}>{s.title}</button>}
              <span className="now-sub">{s.sub}</span></div>
            </div>
          </div>
          <div className="now-acts">
            <button type="button" className="btn btn-primary" onClick={() => (s.task ? nav(`/focus?task=${s.task.id}`) : nav(s.href!))}><Play size={16} />Let’s start</button>
            <button type="button" className="btn krom" title="Suggest something else" onClick={other}><Shuffle size={16} /><span className="yazi">Another</span></button>
            {s.task && <button type="button" className="btn btn-glass icon-btn" aria-label="Done" title="Done" onClick={done}><Check size={17} /></button>}
          </div>
        </>
      )}
    </section>
  );
}

const MOODS: [string, string, Renk][] = [['calm', 'Calm', 'ev'], ['inspired', 'Inspired', 'ogren'], ['happy', 'Happy', 'insan'], ['tired', 'Tired', 'atolye'], ['anxious', 'Tense', 'is']];
export const MOOD_RENK: Record<string, Renk> = { radiant: 'insan', happy: 'insan', calm: 'ev', tired: 'atolye', sad: 'atolye', anxious: 'is', angry: 'is', inspired: 'ogren' };
export function MoodBox({ title }: { title: string }) {
  const today = todayKey(), j = useJournal(today), qc = useQueryClient(), toast = useToast();
  const cur = j.data?.day?.mood ?? null;
  const [opt, setOpt] = useState<string | null | undefined>(undefined);
  useEffect(() => setOpt(undefined), [cur]);
  const val = opt === undefined ? cur : opt;
  async function pick(m: string) {
    const next = val === m ? null : m; setOpt(next); play('drop');
    try { const jd = await ensureJournalDay(today); const { error } = await supabase.from('journal_days').update({ mood: next }).eq('id', jd.id); if (error) throw error; qc.invalidateQueries({ queryKey: ['journal'] }); } catch (x) { setOpt(undefined); toast.fail(x); }
  }
  return (
    <section className="glass panel mood-box">
      <div className="panel-head"><h2>{title}</h2></div>
      <div className="mood-row" role="radiogroup" aria-label={title}>
        {MOODS.map(([k, l, r], i) => <button key={k} type="button" role="radio" aria-checked={val === k} data-g="none" className={`mood-b${val === k ? ' on' : ''}`} onClick={() => pick(k)}><Dab renk={r} size={48} seed={i + 3} /><span>{l}</span></button>)}
      </div>
    </section>
  );
}

/** repeating things as glass water drops: today's one fills when it is done. No streaks, no guilt. */
export function HabitBox({ title }: { title: string }) {
  const today = todayKey(), all = useTasks(), projects = useProjects(), tick = useTickRepeat(), { openTask } = useEditors();
  const reps = useMemo(() => repeatsOf(all.data ?? [], today), [all.data, today]), now = reps.filter((r) => r.state !== 'later'), list = now.slice(0, 8), later = reps.find((r) => r.state === 'later'), yeni = () => openTask({ due_date: today, rrule: 'FREQ=DAILY' });
  const nDone = now.filter((r) => r.state === 'done').length;
  return (
    <section className="glass panel habit-box">
      <div className="panel-head"><h2>{title}</h2>{now.length > 0 && <span className="small no-i18n">{`${nDone}/${now.length}`}</span>}<button type="button" className="btn icon-btn btn-sm" aria-label="Add a repeat" title="Add a repeat" onClick={yeni}><Plus size={15} /></button></div>
      {!reps.length ? !!all.data && <p className="muted">Something you want to do every day or every week? Add it once, it comes back by itself.</p> : !now.length ? <p className="muted">Nothing repeats today.</p> : (
        <KayanListe className="habit-row">
          {list.map((r) => (
            <div key={r.id} className={`habit-b${r.state === 'done' ? ' bitti' : ''}`} data-r={renkOfTask(r.task, projects.data)}>
              <Damla on={r.state === 'done'} size={32} label={`${r.task.title}: ${r.state === 'done' ? 'done' : 'mark as done'}`} onClick={() => tick(r)} />
              <button type="button" className="habit-n" data-g="none" title={r.task.title} onClick={() => openTask(r.task)}><span className="no-i18n">{r.task.title}</span>{r.state === 'waiting' && <small>{`since ${formatShort(r.since!)}`}</small>}</button>
            </div>
          ))}
        </KayanListe>
      )}
      {reps.length > 0 && <Link className="more habit-l" to="/habits">{now.length > list.length ? <span>{`${now.length - list.length} more today`}</span> : later ? <><span className="no-i18n">{later.task.title}</span><span>{formatRelative(later.next!)}</span></> : <span>All repeats</span>}<ChevronRight size={15} /></Link>}
    </section>
  );
}

export function MonthTablo() {
  const ym = todayKey().slice(0, 7), tasks = useTasks(), projects = useProjects();
  const p = useMemo(() => monthPaint(ym, tasks.data ?? [], projects.data), [ym, tasks.data, projects.data]);
  const m = MONTHS[Number(ym.slice(5, 7)) - 1];
  return (
    <section className="glass panel tablo-box">
      <div className="panel-head"><h2>{m}</h2></div>
      <Link to={`/summary/${ym}`} className="tablo-l" aria-label={`${m} painting`}><Tablo kind={monthKind(ym)} seed={monthSeed(ym)} n={Math.max(5, p.days + 4)} mix={p.mix} w={160} h={160} /></Link>
    </section>
  );
}

/** one small frame: her photo; an artwork stands in while the photo is on its way, or for good if it cannot be opened */
function Photo({ f, spare }: { f: FileRec; spare?: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; setSrc(null); smallPhoto(f.storage_path).then((u) => on && setSrc(u)).catch(() => undefined); return () => { on = false; }; }, [f.storage_path]);
  const s = src ?? spare; return s ? <img src={s} alt={src ? f.title : ''} decoding="async" /> : <span className="ph" />;
}
export function GalleryBox({ title }: { title: string }) {
  const files = useFiles(), nfts = useNfts(), nftOn = useNftEnabled(); const day = Math.floor(Date.now() / 86_400_000);
  const photos = (files.data ?? []).filter((f) => f.mime.startsWith('image/')); const arts = nftOn ? (nfts.data?.items ?? []).filter((n) => n.thumb) : [];
  const count = photos.length + arts.length;
  const pick: { key: string; to: string; node: React.ReactNode }[] = [];
  for (let i = 0; i < 5; i++) {
    const wantPhoto = i % 2 === 1 || !arts.length; const f = photos[(i >> 1) + (arts.length ? 0 : i - (i >> 1))];
    if (wantPhoto && f) pick.push({ key: f.id, to: '/gallery', node: <><Photo f={f} spare={arts.length ? arts[(day * 13 + i * 37) % arts.length].thumb : null} /><Zaman at={f.created_at} /></> });
    else if (arts.length) { const n = arts[(day * 13 + i * 37) % arts.length]; pick.push({ key: n.contract + n.tokenId + i, to: `/collections/${n.c}?artwork=${n.contract.slice(0, 10).toLowerCase()}-${n.tokenId}`, node: <img src={n.thumb!} alt={n.name} decoding="async" onError={(e) => { const o = arts[(day * 13 + i * 37 + 1) % arts.length].thumb!; if (!e.currentTarget.src.endsWith(o)) e.currentTarget.src = o; }} /> }); }
  }
  return (
    <section className="glass panel gal-box">
      <div className="panel-head"><h2>{title}</h2><Link className="more" to="/gallery">{count ? `${count} images` : 'Open'}</Link></div>
      {pick.length ? <div className="gal-grid" data-n={pick.length}>{pick.map((p) => <Link key={p.key} to={p.to} className="cerceve" data-g="frame">{p.node}</Link>)}</div> : <Link to="/gallery" className="btn btn-sm">Add your first photo</Link>}
    </section>
  );
}
