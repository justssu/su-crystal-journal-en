// My story: the week as a chapter, the month as a painting, the year as a wall of twelve. All of it comes from what was really lived.
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, ChevronLeft, ChevronRight, Download, Frame, GalleryVerticalEnd, Image, PenLine, Share2, Sparkles } from 'lucide-react';
import { PageHead } from '../components/Shell';
import { useToast } from '../components/ui';
import { uploadFile, useAllPages, useCalendarRange, useFiles, useJournalGoals, useProjects, useTasks } from '../lib/data';
import { addDays, dayKeyOf, daysBetween, daysInMonth, MONTHS, parseKey, startOfWeek, todayKey, WEEKDAYS_SHORT } from '../lib/dates';
import type { Task } from '../lib/types';
import { useDil } from './dil';
import { snapshot } from './engine';
import { monthKind, monthPaint, monthSeed, renkOfTask, renkOfText } from './life';
import { useNight } from './night';
import { Akis, Paint, Tablo } from './parts';
import { renkOf, type Renk } from './pal';
import { picture } from './signs';
import { play } from './sound';

const REN: Record<Renk, [string, string]> = { atolye: ['blue', 'mavi'], ev: ['turquoise', 'turkuaz'], beden: ['green', 'yeşil'], insan: ['amber', 'kehribar'], is: ['red', 'kırmızı'], ogren: ['violet', 'mor'], gul: ['pink', 'pembe'], krom: ['silver', 'gümüş'], gece: ['night', 'gece'] };
const AREA: Record<Renk, [string, string]> = { atolye: ['the studio', 'atölye'], ev: ['home', 'ev'], beden: ['your body', 'bedenin'], insan: ['people', 'insanlar'], is: ['work', 'iş'], ogren: ['learning', 'öğrenmek'], gul: ['love', 'sevgi'], krom: ['quiet', 'sessizlik'], gece: ['night', 'gece'] };
const GUN = ['pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi', 'pazar'], DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const dayOf = (t: Task) => (t.completed_at ? dayKeyOf(t.completed_at) : '');
const most = <T,>(l: T[]) => { const m = new Map<T, number>(); l.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
/** a small name for a stretch of days, from the colour that led it; the same days always get the same name */
function baslik(top: Renk | undefined, seed: number, L: (e: string, t: string) => string) {
  if (!top) return L('A quiet blank page', 'Sessiz, boş bir sayfa'); const [e, t] = REN[top];
  const N: [string, string][] = [[`The ${e} that led the way`, `Yolu açan ${t}`], [`${cap(e)}, slowly`, `Ağır ağır ${t}`], [`Learning from ${e}`, `Durmayı öğrenen ${t}`], [`A lot of ${e}`, `Bol bol ${t}`], [`${cap(e)} with the window open`, `Penceresi açık ${t}`]]; return L(...N[seed % N.length]);
}
const StoryTabs = ({ on }: { on: 'w' | 'm' | 'y' }) => { const k = todayKey(); return <div className="seg" role="group" aria-label="Story"><Link to="/summary" className={on === 'w' ? 'on' : ''}>Week</Link><Link to={`/summary/${k.slice(0, 7)}`} className={on === 'm' ? 'on' : ''}>Month</Link><Link to={`/summary/${k.slice(0, 4)}`} className={on === 'y' ? 'on' : ''}>Year</Link></div>; };

export function WeekStory({ start }: { start?: string }) {
  const L = useDil(), today = todayKey(), nav = useNavigate(), s = startOfWeek(start && /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : today), e = addDays(s, 6), tasks = useTasks(), projects = useProjects(), cal = useCalendarRange(s, e), days = useJournalGoals(s, e), pages = useAllPages(), files = useFiles();
  const done = useMemo(() => (tasks.data ?? []).filter((t) => dayOf(t) >= s && dayOf(t) <= e), [tasks.data, s, e]), renk = done.map((t) => renkOfTask(t, projects.data)), top = most(renk)[0]?.[0];
  const events = cal.data?.events ?? [], wrote = (pages.data ?? []).filter((p) => p.journal_day && p.journal_day >= s && p.journal_day <= e), photos = (files.data ?? []).filter((f) => f.mime.startsWith('image/') && dayKeyOf(f.created_at) >= s && dayKeyOf(f.created_at) <= e), moods = (days.data ?? []).filter((d) => d.mood);
  const per = Array.from({ length: 7 }, (_, i) => { const k = addDays(s, i), a = done.filter((t) => dayOf(t) === k), ev = events.filter((x) => dayKeyOf(x.starts_at) === k); return { k, n: a.length + ev.length, r: a[0] ? renkOfTask(a[0], projects.data) : ev[0] ? renkOfText(ev[0].title) ?? renkOf(ev[0].title) : null }; });
  const passed = Math.min(7, daysBetween(s, today) + 1), pal = per.slice(0, Math.max(1, passed)).map((d) => d.r).filter(Boolean) as Renk[], wid = per.slice(0, Math.max(1, passed)).map((d) => (d.n ? Math.min(1.15, 0.72 + d.n * 0.12) : 0.42));
  const busy = per.reduce((a, b) => (b.n > a.n ? b : a)), bi = daysBetween(s, busy.k), quiet = per.slice(0, passed).filter((d) => !d.n).length, a = parseKey(s), b = parseKey(e), no = Math.ceil((daysBetween(`${b.y}-01-01`, e) + 1) / 7);
  const lines: string[] = []; const nd = done.length, titles = done.slice(-3).map((t) => `“${t.title}”`);
  if (!nd && !events.length) lines.push(L('Nothing was written down this week yet. That is a story too.', 'Bu hafta henüz bir şey yazılmadı. Bu da bir hikâye.'));
  else {
    if (busy.n) lines.push(L(`The fullest day was ${DAY[bi]}: ${busy.n} marks.`, `En dolu gün ${GUN[bi]}ydı: ${busy.n} iz bıraktın.`.replace('salıydı', 'salıydı').replace('çarşambaydı', 'çarşambaydı').replace('pazartesiydı', 'pazartesiydi').replace('perşembeydı', 'perşembeydi').replace('cumartesiydı', 'cumartesiydi').replace('pazarydı', 'pazardı')));
    if (nd) lines.push(L(`You finished ${nd} ${nd === 1 ? 'thing' : 'things'}${titles.length ? `, among them ${titles.join(', ')}` : ''}.`, `${nd} işi bitirdin${titles.length ? `; aralarında ${titles.join(', ')} var` : ''}.`));
    if (events.length) lines.push(L(`${events.length} ${events.length === 1 ? 'meeting' : 'meetings and events'} found a place too.`, `${events.length} etkinlik de yerini buldu.`));
    if (quiet > 1 && passed > 2) lines.push(L(`${quiet} days stayed quiet. The painting needs its empty spaces.`, `${quiet} gün sessiz geçti. Tabloya boşluk da gerekir.`));
  }
  const area = top && most(renk)[0][1] >= 3 ? L(`Most of this week’s strokes belong to ${AREA[top][0]}. It has been your ground.`, `Bu haftanın izlerinin çoğu ${AREA[top][1]} tarafında. Zeminin orası oldu.`) : L('No single colour led this week. A little of everything.', 'Bu hafta tek bir renk öne çıkmadı. Her şeyden biraz.');
  const old = (tasks.data ?? []).filter((t) => ['todo', 'doing', 'postponed'].includes(t.status) && t.due_date && t.due_date < s).sort((x, y) => x.due_date!.localeCompare(y.due_date!))[0];
  const next = (tasks.data ?? []).filter((t) => ['todo', 'doing', 'postponed'].includes(t.status) && t.due_date && t.due_date > e && t.due_date <= addDays(e, 7)).slice(0, 3).map((t) => t.title);
  const mn = (m: number) => L(MONTHS[m], AYLAR[m]);
  return (
    <>
      <PageHead title={<span className="no-i18n">{baslik(top, no, L)}</span>} sub={<span className="no-i18n">{L(`Chapter ${no}, ${mn(a.m)} ${a.d} – ${b.d}`, `${no}. bölüm, ${a.m === b.m ? `${a.d}–${b.d} ${mn(b.m)}` : `${a.d} ${mn(a.m)} – ${b.d} ${mn(b.m)}`}`)}</span>}>
        <div className="row"><button type="button" className="btn btn-glass icon-btn" aria-label="Previous week" onClick={() => nav(`/summary/w-${addDays(s, -7)}`)}><ChevronLeft size={17} /></button><button type="button" className="btn btn-glass icon-btn" aria-label="Next week" disabled={addDays(s, 7) > today} onClick={() => nav(`/summary/w-${addDays(s, 7)}`)}><ChevronRight size={17} /></button></div><StoryTabs on="w" />
      </PageHead>
      <section className="glass panel hafta-iz"><Akis pal={pal.length ? pal : ['krom']} v={passed / 7} t={38} amp={18} widths={wid} seed={no} /><div className="hafta-g">{WEEKDAYS_SHORT.map((d, i) => <Link key={d} to={`/day/${addDays(s, i)}`}>{d}</Link>)}</div></section>
      <div className="hikaye">
        <section className="glass panel hikaye-m"><div className="no-i18n">{lines.map((x) => <p key={x}>{x}</p>)}</div><small className="muted no-i18n">{L(`Written from ${wrote.length} journal pages, ${nd} tasks, ${photos.length} photos and ${moods.length} moods.`, `${wrote.length} günlük, ${nd} iş, ${photos.length} fotoğraf ve ${moods.length} ruh halinden yazıldı.`)}</small><div className="row"><Link className="btn btn-primary" to={`/journal/${e > today ? today : e}`}><PenLine size={15} />Add your own words</Link></div></section>
        <div className="sutun"><section className="glass panel"><div className="panel-head"><h2>A pattern</h2></div><p className="no-i18n">{area}</p></section>
          {old && <section className="glass panel"><div className="panel-head"><h2>An open line</h2></div><p className="no-i18n">{L(`“${old.title}” has been waiting for ${daysBetween(old.due_date!, today)} days.`, `“${old.title}” ${daysBetween(old.due_date!, today)} gündür bekliyor.`)}</p><div className="row" style={{ marginTop: 12 }}><Link className="btn btn-glass" to={`/focus?task=${old.id}`}><Sparkles size={15} />Give it a little time</Link></div></section>}</div>
      </div>
      <section className="glass panel ipucu"><h2 className="no-i18n">{L(`A hint for chapter ${no + 1}`, `${no + 1}. bölüm için ipucu`)}</h2><p className="no-i18n">{next.length ? next.join(', ') : L('Next week is still completely white.', 'Gelecek hafta hâlâ bembeyaz.')}</p><Link className="btn btn-glass" to={`/summary/${today.slice(0, 7)}`}><Frame size={15} />This month’s painting</Link></section>
    </>
  );
}

const save = (c: HTMLCanvasElement, name: string) => new Promise<void>((r) => c.toBlob((b) => { if (b) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } r(); }, 'image/png'));
export function MonthWall({ ym }: { ym: string }) {
  useNight(false); const L = useDil(), tasks = useTasks(), projects = useProjects(), nav = useNavigate(), toast = useToast(), qc = useQueryClient(), [busy, setBusy] = useState(false), [hot, setHot] = useState<string | null>(null), box = useRef<HTMLDivElement>(null);
  const p = useMemo(() => monthPaint(ym, tasks.data ?? [], projects.data), [ym, tasks.data, projects.data]), mi = Number(ym.slice(5, 7)) - 1, y = Number(ym.slice(0, 4)), seed = monthSeed(ym), kind = monthKind(ym), W = 420, H = 420, n = Math.max(8, 12 + p.days * 2), mk = p.mix.join();
  const done = useMemo(() => (tasks.data ?? []).filter((t) => dayOf(t).startsWith(ym)), [tasks.data, ym]), lived = useMemo(() => [...new Set(done.map(dayOf))].sort(), [done]), top = most(done.map((t) => renkOfTask(t, projects.data))).slice(0, 2), art = useMemo(() => picture(kind, seed, n, W, H, p.mix), [kind, seed, n, mk]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = todayKey(), left = ym === today.slice(0, 7) ? daysInMonth(y, mi) - Number(today.slice(8)) : 0, mn = L(MONTHS[mi], AYLAR[mi]);
  /** which day does the touched stroke belong to */
  const at = (x: number, yy: number) => { if (!lived.length) return null; const r = box.current!.getBoundingClientRect(), ins = 10, k = Math.max((r.width - 2 * ins) / W, (r.height - 2 * ins) / H), px = (x - r.left - r.width / 2) / k + W / 2, py = (yy - r.top - r.height / 2) / k + H / 2; let best = -1, bd = 1e9; art.forEach((s, i) => s.p.forEach((q) => { const d = Math.hypot(q[0] - px, q[1] - py) - q[2]; if (d <= bd) { bd = d; best = i; } })); return best < 0 || bd > 26 ? null : lived[Math.min(lived.length - 1, Math.floor((best / art.length) * lived.length))]; };
  const make = (w: number, h: number, pad = 0) => snapshot(art, W, H, w, h, '#0b0a12', pad);
  async function run(f: () => Promise<void>) { setBusy(true); try { await f(); } catch (x) { if ((x as Error).name !== 'AbortError') toast.fail(x); } finally { setBusy(false); } }
  const file = async (w: number, h: number, pad?: number) => { const c = await make(w, h, pad); if (!c) throw new Error('The painting is not ready yet.'); const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png')); return new File([b!], `${mn}-${y}.png`, { type: 'image/png' }); };
  const names = hot ? done.filter((t) => dayOf(t) === hot).slice(0, 2).map((t) => t.title) : [];
  return (
    <div className="ay-tablo">
      <div className="ay-sol"><div ref={box} className="ay-cer" role="button" tabIndex={0} aria-label="Touch a stroke, open that day" onPointerMove={(e) => setHot(at(e.clientX, e.clientY))} onPointerLeave={() => setHot(null)} onClick={(e) => { const d = at(e.clientX, e.clientY); if (d) nav(`/day/${d}`); }} onKeyDown={(e) => { if (e.key === 'Enter' && lived.length) nav(`/day/${lived.at(-1)}`); }}><Paint strokes={art} w={W} h={H} fit="cover" grow clip={10} g="tablo" className="tablo" style={{ position: 'absolute', inset: 0 }} label={`${mn} ${y}`} /></div><p className="small">When you share it only the picture goes; the days inside stay with you.</p></div>
      <div className="sutun"><section className="glass panel"><small className="no-i18n">{mn} {y}</small><h1><span className="no-i18n">{baslik(top[0]?.[0], mi + y, L)}</span></h1><p className="no-i18n">{lived.length ? L(`${lived.length} days, ${p.done} strokes.${top[0] ? ` ${cap(REN[top[0][0]][0])} is ${AREA[top[0][0]][0]}` : ''}${top[1] ? `, ${REN[top[1][0]][0]} is ${AREA[top[1][0]][0]}` : ''}.${left ? ` ${left} days left to paint.` : ''}`, `${lived.length} gün, ${p.done} fırça izi.${top[0] ? ` ${cap(REN[top[0][0]][1])} ${AREA[top[0][0]][1]}` : ''}${top[1] ? `, ${REN[top[1][0]][1]} ${AREA[top[1][0]][1]}` : ''}.${left ? ` Boyanacak ${left} gün daha var.` : ''}`) : L('This month is still an open canvas.', 'Bu ay hâlâ boş bir tuval.')}</p></section>
        <section className="glass panel"><b>Touch a stroke, open that day</b><p className="small no-i18n">{hot ? `${Number(hot.slice(8))} ${mn}${names.length ? `: ${names.join(', ')}` : ''}` : L('Every stroke is something you did.', 'Her iz yaptığın bir şey.')}</p></section>
        <div className="ay-dugme"><button type="button" className="btn krom" disabled={busy} onClick={() => void run(async () => { await uploadFile(await file(2000, 2000)); qc.invalidateQueries({ queryKey: ['files'] }); play('complete'); toast.ok('It hangs in My Gallery now'); })}><GalleryVerticalEnd size={16} />Hang in my gallery</button>
          <button type="button" className="btn btn-glass" disabled={busy} onClick={() => void run(async () => { const c = await make(3600, 3600, 0.05); if (c) await save(c, `${mn}-${y}-baski.png`); })}><Download size={15} />For printing</button><button type="button" className="btn btn-glass" disabled={busy} onClick={() => void run(async () => { const k = Math.min(3, devicePixelRatio || 1), c = await make(Math.round(screen.width * k), Math.round(screen.height * k)); if (c) await save(c, `${mn}-${y}-duvar.png`); })}><Image size={15} />Wallpaper</button>
          <button type="button" className="btn btn-glass" disabled={busy} onClick={() => void run(async () => { const f = await file(1600, 1600, 0.05); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const c = await make(1600, 1600, 0.05); if (c) await save(c, f.name); } })}><Share2 size={15} />Share</button></div>
        <StoryTabs on="m" /></div>
    </div>
  );
}

export function YearWall({ year }: { year: string }) {
  const L = useDil(), tasks = useTasks(), projects = useProjects(), today = todayKey(), y = Number(year);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => { const ym = `${year}-${String(i + 1).padStart(2, '0')}`; return { ym, i, p: monthPaint(ym, tasks.data ?? [], projects.data) }; }), [year, tasks.data, projects.data]);
  const words = useMemo(() => { const w = (tasks.data ?? []).filter((t) => dayOf(t).startsWith(year)).flatMap((t) => t.title.toLocaleLowerCase('tr').match(/[\p{L}]{4,}/gu) ?? []); return most(w)[0]; }, [tasks.data, year]);
  const card = ({ ym, i, p }: (typeof months)[number]) => { const future = ym > today.slice(0, 7), n = p.days ? 12 + p.days * 2 : 0; return <Link key={ym} to={`/summary/${ym}`} className={`yil-k${future ? ' bos' : ''}`}><Tablo kind={monthKind(ym)} seed={monthSeed(ym)} n={n} mix={p.mix} night={!!p.days && i % 3 !== 1} w={150} h={180} label={`${MONTHS[i]} ${year}`} /><b>{MONTHS[i]}</b><small className="no-i18n">{future ? L('not painted yet', 'henüz boyanmadı') : ym === today.slice(0, 7) ? L(`${daysInMonth(y, i) - Number(today.slice(8))} days left`, `${daysInMonth(y, i) - Number(today.slice(8))} gün kaldı`) : p.days ? L(`${p.days} days, ${p.done} strokes`, `${p.days} gün, ${p.done} iz`) : L('an empty frame', 'boş bir çerçeve')}</small></Link>; };
  return (
    <>
      <PageHead title={<span className="no-i18n">{L(`Your ${year} exhibition`, `${year} sergin`)}</span>} sub="Twelve months, twelve different shapes."><StoryTabs on="y" /></PageHead>
      <section className="glass panel yil-d">{months.slice(0, 6).map(card)}</section><section className="glass panel yil-d">{months.slice(6).map(card)}</section>
      {words && words[1] > 1 && <section className="glass panel ipucu"><h2 className="no-i18n">{L(`The word of the year: “${words[0]}”`, `Yılın en çok geçen kelimesi: “${words[0]}”`)}</h2><p className="no-i18n">{L(`You wrote it ${words[1]} times.`, `${words[1]} kez yazdın.`)}</p><Link className="btn btn-glass" to={`/calendar/year/${year}-01-01`}><BookOpen size={15} />Open the year</Link></section>}
    </>
  );
}
