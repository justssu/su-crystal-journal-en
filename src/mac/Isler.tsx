// The task tool of the Mac: tick, write ("tomorrow 15:00 …" goes to its day), correct the name in place, move to tomorrow, delete.
// Deleted and moved rows stay for a moment with "Undo"; deleted ones are in the journal's Trash as well.
// The look is the owner's choice of 28 Dec 2026: five lanes between twisted rails of chrome, each a whirl of balls that falls into a deep hole, in the colours of the
// notebook's palette at this moment. In each lane a marble of glass turns by itself; when the task is done it rolls over the words, goes round the hole and out to the right,
// and the lane grows a little darker. Painted live by ray/cizer.ts (the designs: docs/widget-denemeleri/kure-6/girdap).
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type WheelEvent } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Plus, Trash2, Undo2 } from 'lucide-react';
import { useCompleteTask, usePostponeTask, useSaveTask, useSoftDelete, useTasks } from '../lib/data';
import { addDays, minutesOf, toInstant, todayKey } from '../lib/dates';
import { OPEN_STATUSES, type Task } from '../lib/types';
import { supabase } from '../lib/supabase';
import { splitWhen, type When } from '../lib/whenText';
import { enYeni, yeniBitti } from '../su19/life';
import { useDil } from '../su19/dil';
import { play } from '../su19/sound';
import { rayKur } from './ray/cizer';
import './ray/ray.css';

type Iz = { t: Task; tur: 'sil' | 'yarin'; is: Promise<unknown>; hata?: boolean };
const KAL = 8000;
/** how many lanes the picture has */
const SIRA = 5;

/** the panel is seldom the key window, so CSS :hover sleeps; the place of the pointer comes from the app (suEgim) */
let ustte: Element | null = null, birak = 0;
export function ustune(gx: number, gy: number) {
  const r = document.elementFromPoint(innerWidth / 2 - gx * 700, innerHeight / 2 - gy * 500)?.closest('.pn-r') ?? null;
  if (r !== ustte) { ustte?.removeAttribute('data-ust'); r?.setAttribute('data-ust', ''); ustte = r; }
  clearTimeout(birak); birak = window.setTimeout(() => { ustte?.removeAttribute('data-ust'); ustte = null; }, 6000);
}

let cizen: ReturnType<typeof rayKur> | null = null;
/** the window is covered: nothing is painted until it can be seen again */
export const rayDur = (v: boolean) => cizen?.uyu(v);

/** a name in the lettering of the day tool; a longer one is written smaller, and what is too long for a line takes two. On the way of the marble every letter stands for itself. */
const olc = document.createElement('canvas').getContext('2d')!, harf = new Intl.Segmenter();
const Ad = ({ s, yol }: { s: string; yol: boolean }) => {
  olc.font = '400 22px Gloock'; olc.fontKerning = 'none'; const px = Math.min(22, (22 * 260) / olc.measureText(s).width), iki = px < 16.5;
  return <span className="ray-gol"><span className="ray-yz" style={{ fontSize: iki ? undefined : px }} data-iki={iki || undefined} data-yol={yol || undefined}>{!yol ? s : s.split(/(\s+)/).map((w, i) => (i % 2 ? <i key={i} className="ray-h"> </i> : <span key={i} className="ray-w">{[...harf.segment(w)].map((h, j) => <b key={j} className="ray-h">{h.segment}</b>)}</span>))}</span></span>;
};

export function Isler() {
  const today = todayKey(), tasks = useTasks(), complete = useCompleteTask(), save = useSaveTask(), postpone = usePostponeTask(), remove = useSoftDelete('tasks');
  const [els, setEls] = useState<Record<string, boolean>>({}), [iz, setIz] = useState<Record<string, Iz>>({}), [ad, setAd] = useState<Record<string, string>>({});
  const all = tasks.data ?? [], done = (t: Task) => els[t.id] ?? t.status === 'done';
  const pool = all.filter((t) => !iz[t.id] && OPEN_STATUSES.includes(t.status) && !t.parent_task_id && (!t.due_date || t.due_date <= today));
  // what was written last stands at the top; a ticked one keeps its place, crossed out, for 24 hours
  const list = [...pool, ...Object.values(iz).map((x) => x.t), ...all.filter((t) => !iz[t.id] && !t.parent_task_id && yeniBitti(t))].sort(enYeni);
  const [yolda, setYolda] = useState<Record<string, number>>({}); // whose marble is on its way
  const tick = (t: Task) => { const v = !done(t), n = Date.now(); setEls((o) => ({ ...o, [t.id]: v })); setYolda((o) => ({ ...o, [t.id]: n })); setTimeout(() => setYolda((o) => { if (o[t.id] !== n) return o; const y = { ...o }; delete y[t.id]; return y; }), 2500); play(v ? 'complete' : 'drop'); complete.mutateAsync({ id: t.id, done: v }).catch(() => undefined).finally(() => setTimeout(() => setEls((o) => { const n = { ...o }; delete n[t.id]; return n; }), 2500)); };

  // ── delete, tomorrow, undo ──
  const saat = useRef<Record<string, number>>({});
  const cik = (id: string) => { clearTimeout(saat.current[id]); setIz((o) => { const n = { ...o }; delete n[id]; return n; }); };
  const kal = (id: string, ms = KAL) => { clearTimeout(saat.current[id]); saat.current[id] = window.setTimeout(() => cik(id), ms); };
  const kaldir = (t: Task, tur: Iz['tur']) => {
    const g = addDays(today, 1), a = t.starts_at ? minutesOf(t.starts_at) : null, b = t.ends_at ? minutesOf(t.ends_at) : null; play('whoosh');
    const is = tur === 'sil' ? remove.mutateAsync(t.id) : postpone.mutateAsync({ id: t.id, due_date: g, starts_at: a == null ? null : toInstant(g, a), ends_at: a == null ? null : toInstant(g, b != null && b > a ? b : a + 60) });
    setIz((o) => ({ ...o, [t.id]: { t, tur, is } })); kal(t.id);
    is.catch(() => { setIz((o) => (o[t.id] ? { ...o, [t.id]: { ...o[t.id], hata: true } } : o)); kal(t.id, 4000); });
  };
  const geri = async (x: Iz) => {
    kal(x.t.id, 60_000); play('drop');
    try {
      await x.is; const { id, due_date, starts_at, ends_at, status, postpone_count } = x.t;
      const { error } = await supabase.from('tasks').update(x.tur === 'sil' ? { deleted_at: null } : { due_date, starts_at, ends_at, status, postpone_count }).eq('id', id); if (error) throw error;
      await tasks.refetch(); cik(id);
    } catch { setIz((o) => (o[x.t.id] ? { ...o, [x.t.id]: { ...o[x.t.id], hata: true } } : o)); kal(x.t.id, 4000); }
  };

  // ── correct a name in place: Return or a click elsewhere keeps it, Escape leaves it as it was ──
  const [duz, setDuz] = useState<{ id: string; v: string } | null>(null), acikDuz = useRef<string | null>(null);
  const duzelt = (t: Task) => { acikDuz.current = t.id; setDuz({ id: t.id, v: ad[t.id] ?? t.title }); };
  const duzBitti = (t: Task, tutulsun: boolean) => {
    if (acikDuz.current !== t.id || !duz) return; acikDuz.current = null; const title = duz.v.trim(); setDuz(null);
    if (!tutulsun || !title || title === t.title) return;
    setAd((o) => ({ ...o, [t.id]: title }));
    save.mutateAsync({ id: t.id, title }).then(() => tasks.refetch()).catch(() => play('drop')).finally(() => setAd((o) => { const n = { ...o }; delete n[t.id]; return n; }));
  };

  // ── write: the field in the head is always open; Return keeps the task and is ready for the next one, Escape empties it ──
  const alan = useRef<HTMLInputElement>(null), [v, setV] = useState(''), [hata, setHata] = useState(false), [gitti, setGitti] = useState(''), ne = splitWhen(v, today), L = useDil();
  const gunSozu = (d: When) => [d.day === today ? L('Today', 'Bugün') : d.day === addDays(today, 1) ? L('Tomorrow', 'Yarın') : new Date(`${d.day}T12:00:00`).toLocaleDateString(L('en-GB', 'tr-TR'), { weekday: 'short', day: 'numeric', month: 'short' }), d.time].filter(Boolean).join(' ');
  const ekle = async () => {
    const title = (ne?.title ?? v).trim(); if (!title) return alan.current?.focus(); if (save.isPending) return; setHata(false);
    const day = ne?.day ?? today, at = ne?.time ? ne.time.split(':').reduce((a, b) => a * 60 + Number(b), 0) : null;
    try {
      await save.mutateAsync({ title, due_date: day, starts_at: at == null ? null : toInstant(day, at), ends_at: at == null ? null : toInstant(day, at + 60) });
      await tasks.refetch(); if (day <= today) setBas(0); setGitti(ne && day > today ? gunSozu(ne) : ''); setV(''); play('complete');
    } catch { setHata(true); }
  };

  // ── a longer list moves through the five lanes, one task for each step of the wheel ──
  const [bas, setBas] = useState(0), yon = useRef(1), tekerlek = useRef(0), enSon = Math.max(0, list.length - SIRA), ilk = Math.min(bas, enSon);
  const git = (k: number) => { const n = Math.max(0, Math.min(enSon, k)); if (n !== ilk) { yon.current = n > ilk ? 1 : -1; setBas(n); } };
  const cevir = (e: WheelEvent) => { if (Math.sign(e.deltaY) !== Math.sign(tekerlek.current)) tekerlek.current = 0; tekerlek.current += e.deltaY; const n = Math.trunc(tekerlek.current / 36); if (n) { tekerlek.current -= n * 36; git(ilk + n); } };

  const satir = (t: Task) => { const x = iz[t.id], b = done(t), isim = ad[t.id] ?? t.title, d = duz?.id === t.id;
    if (x) return <div className="ray-y ray-iz"><em>{x.hata ? 'Not saved' : x.tur === 'sil' ? 'Deleted' : 'Tomorrow'}</em><span className="no-i18n">{isim}</span>{!x.hata && <button type="button" className="pn-geri" onClick={() => void geri(x)}><Undo2 size={16} strokeWidth={2.6} /><i>Undo</i></button>}</div>;
    return <div className="ray-y">
      {d ? <input className="pn-duz no-mik" autoFocus value={duz.v} aria-label="Edit the name" onChange={(e) => setDuz({ id: t.id, v: e.target.value })} onBlur={() => duzBitti(t, true)} onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') duzBitti(t, true); else if (e.key === 'Escape') duzBitti(t, false); }} />
        : <button type="button" className="pn-ad no-i18n" title={isim} onClick={() => duzelt(t)}><Ad s={isim} yol={!!yolda[t.id]} /></button>}
      {!d && !yolda[t.id] && <div className="pn-el">{!b && <button type="button" title="Move to tomorrow" aria-label="Move to tomorrow" onClick={() => kaldir(t, 'yarin')}><ArrowRight size={18} strokeWidth={2.6} /></button>}<button type="button" title="Delete" aria-label="Delete" onClick={() => kaldir(t, 'sil')}><Trash2 size={17} strokeWidth={2.4} /></button></div>}
    </div>; };
  const [, olculdu] = useState(false); useEffect(() => { void document.fonts.load('400 22px Gloock').then(() => olculdu(true)); }, []); // names are measured once more when their letters are there
  const bitik = !pool.length && !Object.keys(iz).length && !!tasks.data;

  // ── the living picture ──
  const alt = useRef<HTMLDivElement>(null), ust = useRef<HTMLDivElement>(null), [kez, setKez] = useState(0);
  useLayoutEffect(() => { const c = cizen = rayKur(alt.current!, ust.current!, () => setTimeout(() => setKez((n) => n + 1), 800)); return () => { c.kapat(); if (cizen === c) cizen = null; }; }, [kez]);
  useLayoutEffect(() => { cizen?.sirala(Array.from({ length: SIRA }, (_, i) => { const t = list[ilk + i]; return t && !iz[t.id] ? { id: t.id, bitti: done(t) } : null; })); });

  return <section className="pn ray" onWheel={cevir}><div className="ray-r" ref={alt} />
    <div className="ray-bas"><input ref={alan} className="ray-in no-mik" data-hata={hata || undefined} value={v} placeholder={gitti ? 'Saved for that day' : 'What needs doing?'} aria-label="Write a task" onChange={(e) => { setV(e.target.value); setHata(false); setGitti(''); }} onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); void ekle(); } else if (e.key === 'Escape') { setV(''); setHata(false); setGitti(''); alan.current?.blur(); } }} />
      {hata ? <small className="ray-gun">Not saved</small> : ne || gitti ? <small className="ray-gun no-i18n">{ne ? gunSozu(ne) : gitti}</small> : !v && <>
        {pool.length > 0 && <small className="ray-say no-i18n" aria-label={L(`${pool.length} tasks left`, `${pool.length} iş kaldı`)}>{pool.length}</small>}
        {enSon > 0 && <div className="ray-ok"><button type="button" title="Previous tasks" aria-label="Previous tasks" disabled={!ilk} onClick={() => git(ilk - SIRA)}><ChevronUp size={20} strokeWidth={2.8} /></button><button type="button" title="Next tasks" aria-label="Next tasks" disabled={ilk >= enSon} onClick={() => git(ilk + SIRA)}><ChevronDown size={20} strokeWidth={2.8} /></button></div>}</>}</div>
    <button type="button" className="ray-art" title="Write a task" aria-label="Write a task" onClick={() => void ekle()}><Plus size={21} strokeWidth={3.4} /></button>
    {Array.from({ length: SIRA }, (_, i) => { const t = list[ilk + i], x = t && iz[t.id], b = !!t && !x && done(t); return <div key={i} className="pn-r ray-s" data-bitti={b || undefined} style={{ '--i': i, '--yon': yon.current } as CSSProperties}>
      {t ? <div className="ray-k" key={t.id}><i className="ray-son" />{!x && <button type="button" className="ray-top" aria-pressed={b} aria-label={ad[t.id] ?? t.title} onClick={() => tick(t)} />}{satir(t)}</div> : bitik && i === list.length && <p className="ray-y"><span className="ray-gol"><span className="ray-yz">All done. The day is yours.</span></span></p>}</div>; })}
    <div className="ray-r" ref={ust} />
  </section>;
}
