// The smart journal: write, draw and paint on one page; talk to it, tape photos, keep other notebooks beside the days.
// Three modes over the paper, and only the tools of the chosen one: Write (words go where she touches), Draw, Move (pull anything).
import type { FileRec } from '../../lib/types';
import { MediaPickerDialog } from '../../components/Media';
import { Zaman } from '../../components/Zaman';
import { SesDugme } from '../ses/SesKaydi';
import { DosyaCalar, YoldakiSesler } from '../ses/SesCalar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Brush, CalendarDays, ImagePlus, Check, ChevronLeft, ChevronRight, Eraser, Highlighter, ListPlus, Mic, Move, NotebookPen, PenLine, Plus, Redo2, Smile, Sparkles, Trash2, Type, Undo2, Wand2, X } from 'lucide-react';
import { PageHead } from '../../components/Shell';
import { Dialog, Field, Switch, useToast } from '../../components/ui';
import { BlockEditor, apiRef } from '../../components/editor/BlockEditor';
import { useGeriAl } from '../../components/editor/geriAl';
import { Acilir, birakma } from '../../components/Acilir';
import { TemplatePicker } from '../../components/TemplateUI';
import { applyJournal, useTemplatesFor, type PageSnap, type Template } from '../../lib/templates';
import { supabase } from '../../lib/supabase';
import { ensureJournalDay, ensureJournalPage, linkFile, pageHref, uploadFile, useAllPages, useFiles, useJournalPage, usePageBlocks, useProfile, useProjects, useSaveTask } from '../../lib/data';
import { addDays, formatLong, parseKey, todayKey } from '../../lib/dates';
import { usePrefsWriter } from '../../lib/ui';
import { Thumb } from '../../components/Media';
import { MoodBox } from '../HomeBoxes';
import { MemoryBox } from '../Anilar';
import { TagPicker } from '../../components/TagPicker';
import { hashWords, plainWords as plain } from '../../lib/memories';
import { GlassLayer, Sign } from '../parts';
import { alan, InkBoard, INK_W, useInk, type Ink, type InkTool } from '../ink';
import { canTalk, useKonus } from '../konus';
import { play } from '../sound';
import type { Renk } from '../pal';

const COLORS: [Renk, string][] = [['atolye', 'Blue'], ['ev', 'Sea'], ['beden', 'Green'], ['insan', 'Amber'], ['is', 'Red'], ['gul', 'Pink'], ['ogren', 'Violet'], ['gece', 'Ink']];
const STICKERS = ['eserler', 'bugun', 'fikirler', 'takvim', 'hikaye', 'gunluk', 'galerim', 'isler'];
import { QUESTIONS } from '../questions';
const TODO = /(lazım|gerek\b|gerekiyor|unutma|(?:malı|meli)(?:yım|yim)\b|need to|have to|must |remember to|don.?t forget|should )/i;

export default function Journal() {
  const { date } = useParams(), [sp] = useSearchParams(), nav = useNavigate(), today = todayKey(), day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today, book = sp.get('book');
  const ui = useProfile().data?.ui_prefs ?? {}, write = usePrefsWriter(), books = ui.notebooks ?? [], toast = useToast(), qc = useQueryClient(), pages = useAllPages(); const [add, setAdd] = useState(false), [name, setName] = useState('');
  const cur = books.find((b) => b.id === book), yazildi = pages.data?.find((p) => p.journal_day === day)?.updated_at;
  async function create(n: string) {
    const v = n.trim(); if (!v) return; const { data, error } = await supabase.from('pages').insert({ title: v, icon: '📔', project_id: null, parent_id: null, position: Math.floor(Date.now() / 1000) }).select('id').single(); if (error) return toast.fail(error);
    write((u) => ({ ...u, notebooks: [...(u.notebooks ?? []), { id: data.id, name: v }] })); qc.invalidateQueries({ queryKey: ['pages'] }); setAdd(false); setName(''); nav(`/journal?book=${data.id}`);
  }
  return (
    <>
      <PageHead title="Journal" sub={cur ? <span className="no-i18n">{cur.name}</span> : <>{formatLong(day)}{yazildi && <span> · Last edited: <Zaman at={yazildi} /></span>}</>}>
        {!cur && <div className="row gun-ok"><button type="button" className="btn btn-glass icon-btn" aria-label="Previous day" onClick={() => nav(`/journal/${addDays(day, -1)}`)}><ChevronLeft size={17} /></button>{day !== today && <button type="button" className="btn btn-glass" onClick={() => nav('/journal')}><CalendarDays size={15} />Today</button>}<button type="button" className="btn btn-glass icon-btn" aria-label="Next day" onClick={() => nav(`/journal/${addDays(day, 1)}`)}><ChevronRight size={17} /></button></div>}
        {books.length > 0 && <div className="seg" role="group" aria-label="Notebooks"><Link to="/journal" className={cur ? '' : 'on'}>My days</Link>{books.filter((b) => !pages.data || pages.data.some((p) => p.id === b.id)).map((b) => <Link key={b.id} to={`/journal?book=${b.id}`} className={b.id === book ? 'on' : ''}><span className="no-i18n">{b.name}</span></Link>)}</div>}
        <button type="button" className={books.length ? 'btn krom icon-btn' : 'btn btn-glass'} data-g={books.length ? 'krom' : undefined} aria-label="New notebook" title="New notebook" onClick={() => setAdd(true)}><Plus size={books.length ? 18 : 15} />{!books.length && 'New notebook'}</button>
      </PageHead>
      <Desk key={cur?.id ?? day} day={day} book={cur?.id ?? null} draw={sp.get('draw') === '1'} />
      {add && <Dialog title="New notebook" onClose={() => setAdd(false)}><form onSubmit={(e) => { e.preventDefault(); void create(name); }} style={{ display: 'grid', gap: 14 }}>
        <Field label="Name"><input className="input" value={name} autoFocus onChange={(e) => setName(e.target.value)} placeholder="e.g. Dreams" /></Field>
        <div className="row">{['Studio notebook', 'Dreams', 'Letters'].map((n) => <button type="button" key={n} className="btn btn-glass btn-sm" onClick={(e) => setName(e.currentTarget.textContent ?? n)}><NotebookPen size={14} />{n}</button>)}</div>
        <div className="foot"><span /><button className="btn btn-primary" disabled={!name.trim()}><Check size={15} />Create</button></div></form></Dialog>}
    </>
  );
}

type Mod = 'text' | 'draw' | 'move';
const KALEMLER: [Exclude<InkTool, 'text' | 'move'>, string, typeof PenLine][] = [['pen', 'Pen', PenLine], ['brush', 'Brush', Brush], ['mark', 'Marker', Highlighter], ['erase', 'Eraser', Eraser]];
const hatirla = <T extends string>(k: string, ilk: T): T => { try { return (localStorage.getItem(k) as T) || ilk; } catch { return ilk; } };
const yazKi = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

function Desk({ day, book, draw }: { day: string; book: string | null; draw: boolean }) {
  const nav = useNavigate(), qc = useQueryClient(), toast = useToast(), pages = useAllPages(), projects = useProjects(), jp = useJournalPage(day), today = todayKey();
  // a new day can be written on at once: its page gets its number here and is saved behind her words
  const no = useRef(crypto.randomUUID()).current, [basladi, setBasladi] = useState(false), kayitli = book ?? jp.data?.id ?? null, pageId = kayitli ?? (basladi ? no : null), blocks = usePageBlocks(pageId);
  const [mod, setMod] = useState<Mod>(draw ? 'draw' : 'text'), [kalem, setKalem] = useState(() => hatirla<(typeof KALEMLER)[number][0]>('su:kalem', 'brush')), [renk, setRenk] = useState<Renk>(() => hatirla<Renk>('su:renk', 'atolye')), [size, setSize] = useState(() => Number(hatirla('su:kalin', '14'))), [fresh, setFresh] = useState(false), [pick, setPick] = useState(false), [cubuk, setCubuk] = useState<HTMLDivElement | null>(null), [suslu, setSuslu] = useState<HTMLElement | null>(null);
  const tpls = useTemplatesFor('journal', ['page']), making = useRef<Promise<string> | null>(null), kagit = useRef<HTMLElement>(null);
  const ensure = useCallback(async () => { if (kayitli) return kayitli; making.current ??= ensureJournalPage(day, formatLong(day), no).then((p) => { qc.invalidateQueries({ queryKey: ['pages'] }); return p.id; }, (x) => { making.current = null; throw x; }); return making.current; }, [kayitli, day, no, qc]);
  // one undo for words and drawings, in the order she made them
  const adim = useRef<('y' | 'c')[]>([]), ileri = useRef<('y' | 'c')[]>([]), [, say] = useState(0), yeni = (k: 'y' | 'c') => { adim.current.push(k); ileri.current = []; say((n) => n + 1); };
  const ink = useInk(pageId, ensure, () => yeni('c')), yazi = useGeriAl(pageId, () => yeni('y')); useEffect(() => { adim.current = []; ileri.current = []; say((n) => n + 1); }, [pageId]);
  const geri = async (yon: 'undo' | 'redo') => { if (pageId) await apiRef.get(pageId)?.flush(); const a = yon === 'undo' ? adim.current : ileri.current, k = a.pop(); if (!k) return; (yon === 'undo' ? ileri : adim).current.push(k); if (k === 'c') ink[yon](); else await yazi.step(yon); say((n) => n + 1); };
  const geriR = useRef(geri); geriR.current = geri;
  useEffect(() => { const f = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (!(e.metaKey || e.ctrlKey) || !/^[zy]$/i.test(e.key) || t.closest('input, textarea:not(.blocks *), .dialog, .db')) return; e.preventDefault(); e.stopPropagation(); void geriR.current(e.shiftKey || e.key.toLowerCase() === 'y' ? 'redo' : 'undo'); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  async function start(t?: Template | null) {
    const use = t === undefined ? tpls.all.find((x) => x.id === tpls.defId) : t; setMod('text');
    if (!use) { qc.setQueryData(['blocks', no], (o: unknown) => o ?? []); flushSync(() => { setFresh(true); setBasladi(true); }); void ensure().catch((x) => toast.fail(x)); return; }
    try { await applyJournal(use.content as PageSnap, day, formatLong(day)); setFresh(true); qc.invalidateQueries({ queryKey: ['pages'] }); qc.invalidateQueries({ queryKey: ['blocks'] }); } catch (x) { toast.fail(x); }
  }
  /** puts written lines at the end of the page */
  async function append(rows: { type: string; content: Record<string, unknown> }[]) {
    const id = await ensure(); await apiRef.get(id)?.flush(); const { data } = await supabase.from('page_blocks').select('position').eq('page_id', id).order('position', { ascending: false }).limit(1); let pos = Math.floor(data?.[0]?.position ?? 0) + 1;
    const { error } = await supabase.from('page_blocks').insert(rows.map((r) => ({ page_id: id, type: r.type, content: r.content, position: pos++ }))); if (error) throw error; await qc.invalidateQueries({ queryKey: ['blocks', id] }); qc.invalidateQueries({ queryKey: ['pages'] });
  }
  /** the caret goes to the last line, ready to write */
  const sonaGit = (n = 0) => { const l = kagit.current?.querySelectorAll<HTMLElement>('.kag > .block-row .rich'), e = l?.[l.length - 1]; if (e && !e.textContent) { e.focus(); e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else if (n < 20) setTimeout(() => sonaGit(n + 1), 100); };
  const konus = useKonus((t) => void append([{ type: 'text', content: { text: t } }]).then(() => play('complete'), (x) => toast.fail(x)));
  /** a photo or a sticker lands on the first empty place she can see, never on words or on another picture */
  const place = (n: Partial<Ink>) => {
    const board = kagit.current?.querySelector<HTMLElement>('.ink-b'), z = n.z ?? 110; let x = 500, y = 100;
    if (board) {
      const r = board.getBoundingClientRect(), k = INK_W / r.width, dolu = ink.list.map(alan), kutu = (q: DOMRect) => { if (q.width) dolu.push([(q.left - r.left) * k, (q.top - r.top) * k, (q.right - r.left) * k, (q.bottom - r.top) * k]); };
      board.querySelectorAll('.block-body').forEach((e) => { const t = e.querySelector('.rich'); if (!t) return kutu(e.getBoundingClientRect()); const c = document.createRange(); c.selectNodeContents(t); [...c.getClientRects()].forEach(kutu); });
      const bas = Math.max(0, ((kagit.current!.querySelector('.alet')?.getBoundingClientRect().bottom ?? r.top) - r.top) * k), bos = (a: number, b: number) => !dolu.some((d) => a - z / 2 - 12 < d[2] && a + z / 2 + 12 > d[0] && b - z / 2 - 12 < d[3] && b + z / 2 + 12 > d[1]);
      ara: for (y = bas + z / 2 + 16; y < 40000; y += 24) for (x = INK_W - z / 2 - 20; x > z / 2 + 10; x -= 30) if (bos(x, y)) break ara;
    }
    ink.change([...ink.list, { c: '#2b62ff', s: 10, p: [[Math.round(x), Math.round(y), 0.5]], ...n } as Ink]); play('drop');
  };
  // the recordings of this page stand beside the button: on the paper her drawings would lie over them
  const files = useFiles(), sesler = (blocks.data ?? []).flatMap((b) => { const f = b.file_id ? files.data?.find((x) => x.id === b.file_id) : undefined; return f?.mime.startsWith('audio/') ? [{ ...b, f }] : []; });
  const sesAt = ({ f, ...b }: (typeof sesler)[number]) => apiRef.get(pageId!)?.sesKaldir(b, f);
  const [sec, setSec] = useState(false), [busy, setBusy] = useState(false);
  async function media(fl: ArrayLike<File | FileRec> | null) { if (!fl?.length) return; setBusy(true); try { await ensure(); for (const f of Array.from(fl)) { const r = f instanceof File ? (await uploadFile(f)).rec : f; if (!book) await linkFile(r.id, 'journal_day', (await ensureJournalDay(day)).id); qc.invalidateQueries({ queryKey: ['files'] }); place({ t: 'foto', f: r.id, z: 230 }); } } catch (x) { toast.fail(x); } finally { setBusy(false); } }
  const open = (id: string | null) => id && nav(pageHref(pages.data?.find((x) => x.id === id), projects.data));
  return (
    <div className="masa">
      <div className="sutun">
        <section className="glass panel kagit" ref={kagit}>
          <div className="alet"><GlassLayer />
            <div className="alet-1"><div className="alet-g" role="group" aria-label="Write, draw or move">{([['text', 'Write', Type], ['draw', 'Draw', Brush], ['move', 'Move', Move]] as [Mod, string, typeof PenLine][]).map(([k, l, I]) => <button type="button" key={k} data-ui className={`alet-b${mod === k ? ' on' : ''}`} aria-pressed={mod === k} onClick={() => setMod(k)}><I size={17} />{l}</button>)}</div>
              <div className="alet-u"><button type="button" className="icon-only susle" aria-label="Stickers and photos" title="Stickers and photos" aria-expanded={!!suslu} onClick={(e) => setSuslu(suslu ? null : e.currentTarget)}><Smile size={19} /></button><button type="button" className="icon-only" aria-label="Undo" title="Undo" disabled={!adim.current.length} onMouseDown={birakma} onClick={() => void geri('undo')}><Undo2 size={18} /></button><button type="button" className="icon-only ileri" aria-label="Redo" title="Redo" disabled={!ileri.current.length} onMouseDown={birakma} onClick={() => void geri('redo')}><Redo2 size={18} /></button></div></div>
            {mod === 'text' && <div className="alet-2" ref={setCubuk}>{!pageId && <p className="alet-s">Touch anywhere on the paper and write.</p>}</div>}
            {mod === 'draw' && <div className="alet-2 alet-c" role="toolbar" aria-label="Drawing tools">
              <div className="alet-k">{KALEMLER.map(([k, l, I]) => <button type="button" key={k} data-ui className={`alet-b${kalem === k ? ' on' : ''}`} aria-label={l} title={l} aria-pressed={kalem === k} onClick={() => { setKalem(k); yazKi('su:kalem', k); }}><I size={18} /><span>{l}</span></button>)}</div>
              {kalem !== 'erase' ? <><div className="alet-r">{COLORS.map(([r, l]) => <button type="button" key={r} className={renk === r ? 'on' : ''} aria-label={l} title={l} aria-pressed={renk === r} data-g="dial" data-r={r} onClick={() => { setRenk(r); yazKi('su:renk', r); }} />)}</div>
                <div className="alet-n">{[7, 14, 26].map((s, i) => <button type="button" key={s} className={size === s ? 'on' : ''} data-g={size === s ? 'boya' : 'cam'} aria-label={['Thin', 'Medium', 'Thick'][i]} title={['Thin', 'Medium', 'Thick'][i]} aria-pressed={size === s} onClick={() => { setSize(s); yazKi('su:kalin', String(s)); }}><i style={{ width: 5 + i * 5, height: 5 + i * 5 }} /></button>)}</div></>
                : <button type="button" className="btn btn-glass btn-sm" disabled={!ink.list.length} onClick={() => { ink.change([]); play('remove'); toast.ok('Drawing cleared', () => void geri('undo')); }}><Trash2 size={15} />Clear the drawing</button>}
            </div>}
            {mod === 'move' && <div className="alet-2"><p className="alet-s">Pull anything you see. The dot in its corner changes its size.</p></div>}
          </div>
          {suslu && <Acilir yer={suslu} onClose={() => setSuslu(null)} label="Stickers and photos" en={340} className="boyali"><GlassLayer /><div className="ac-ic">
            <div className="ek-ck">{STICKERS.map((n) => <button type="button" key={n} aria-label="Sticker" title="Sticker" onClick={() => { setSuslu(null); place({ t: 'sticker', n, z: 110 }); }}><Sign name={n} size={44} /></button>)}</div>
            <button type="button" className="ac-s" disabled={busy} onClick={() => { setSuslu(null); setSec(true); }}><ImagePlus size={17} /><span>Photo or video</span></button>
          </div></Acilir>}
        <section className="glass panel masa-alt">
          <div className="row">
            {canTalk && <button type="button" {...konus.bind} className={`btn mik-b ${konus.on ? 'btn-danger' : 'btn-primary'}`}><Mic size={15} />{konus.on ? 'Listening…' : 'Hold and talk'}</button>}
            <SesDugme yazi className="btn btn-glass" boy={15} hedef={() => (kayitli ? { k: 'sayfa', page_id: kayitli } : { k: 'gun', day })} />
            <button type="button" className="btn btn-glass" disabled={busy} onClick={() => setSec(true)}><ImagePlus size={15} />Photo or video</button>
            {!pageId && !book && <button type="button" className="btn btn-glass" onClick={() => setPick(true)}><NotebookPen size={15} />From template</button>}
            {sec && <MediaPickerDialog mode="gallery" visualOnly onFiles={media} onPick={media} onClose={() => setSec(false)} />}
          </div>
          {!!sesler.length && <div className="ses-l">{sesler.map((b) => <DosyaCalar key={b.id} file={b.f} onSil={() => void sesAt(b)} />)}</div>}
          <YoldakiSesler f={(h) => (h.k === 'gun' && h.day === day && !book) || (h.k === 'sayfa' && h.page_id === pageId)} />
          <div className="cikart"><div className="cikart-l">{STICKERS.map((n) => <button type="button" key={n} aria-label="Sticker" title="Sticker" onClick={() => place({ t: 'sticker', n, z: 110 })}><Sign name={n} size={46} /></button>)}</div><StickerFoto onPick={(f) => place({ t: 'foto', f, z: 150 })} /></div>
        </section>
          <InkBoard ink={ink} tool={mod === 'draw' ? kalem : mod} renk={renk} size={size}>
            <div className={`yazi${ink.eski ? ' eski' : ''}`}>
              {pageId ? <BlockEditor key={pageId} pageId={pageId} projectId={null} pages={pages.data ?? []} onOpenPage={open} autoStart={fresh} onOps={yazi.onOps} kagit tasi={mod === 'move'} cubuk={mod === 'text' ? cubuk : null} hazirla={ensure} geri={{ step: (d) => void geri(d), canUndo: adim.current.length > 0, canRedo: ileri.current.length > 0 }} />
                : !jp.isLoading && <button type="button" className="yaz-basla" onClick={() => void start()}>What’s on your mind today…</button>}
              {konus.heard && <p className="duyulan">{konus.heard}</p>}
            </div>
          </InkBoard>
        </section>
      </div>
      <div className="sutun">
        {!book && day === today && <MoodBox title="How are you today?" />}
        <Soru day={day} onAnswer={(q) => { setMod('text'); void append([{ type: 'h3', content: { text: q } }, { type: 'text', content: { text: '' } }]).then(() => sonaGit(), (x) => toast.fail(x)); }} />
        {pageId && <section className="glass panel"><div className="panel-head"><h2>Tags</h2></div><TagPicker type="page" id={pageId} suggest={hashWords((blocks.data ?? []).map((b) => b.content.text ?? ''))} /></section>}
        {!book && <MemoryBox day={day} title="On This Day" quiet />}
        <Akil texts={(blocks.data ?? []).filter((b) => b.content.text && !b.content.ink).map((b) => plain(b.content.text!))} />
      </div>
      {pick && <TemplatePicker kind="journal" extra={['page']} title="Start today from a template" blankLabel="Blank page" offerDefault onClose={() => setPick(false)} onBlank={() => start(null)} onPick={(t) => start(t)} />}
    </div>
  );
}

function StickerFoto({ onPick }: { onPick: (id: string) => void }) {
  const files = useFiles(), [open, setOpen] = useState(false), list = (files.data ?? []).filter((f) => f.mime.startsWith('image/')).slice(0, 60);
  return <><button type="button" className="btn btn-glass" onClick={() => setOpen(true)}><Sparkles size={15} />Make a sticker</button>{open && <Dialog title="Make a sticker" onClose={() => setOpen(false)} wide><p className="small muted">Choose a picture; it goes on the page in a small chrome frame.</p><div className="strip">{list.map((f) => <button type="button" key={f.id} className="strip-item" aria-label={f.title} onClick={() => { onPick(f.id); setOpen(false); }}><Thumb file={f} /></button>)}</div></Dialog>}</>;
}
function Soru({ day, onAnswer }: { day: string; onAnswer: (q: string) => void }) {
  const [n, setN] = useState(0), d = parseKey(day), q = QUESTIONS[(d.d * 5 + d.m * 3 + n) % QUESTIONS.length], ref = useRef<HTMLParagraphElement>(null);
  return <section className="glass panel"><div className="panel-head"><h2>A question from today</h2></div><p ref={ref} className="soru">{q}</p><div className="row"><button type="button" className="btn btn-primary" onClick={() => onAnswer(ref.current?.textContent ?? q)}><PenLine size={15} />Answer</button><button type="button" className="btn btn-glass" onClick={() => setN(n + 1)}><ArrowLeftRight size={15} />Another one</button></div></section>;
}
/** smart help: two separate permissions, both off until she turns them on; works on this device, nothing is sent anywhere */
function Akil({ texts }: { texts: string[] }) {
  const ui = useProfile().data?.ui_prefs ?? {}, write = usePrefsWriter(), save = useSaveTask(), toast = useToast(), ai = ui.ai ?? {}; const [open, setOpen] = useState(false), [done, setDone] = useState<string[]>([]);
  const set = (k: 'read' | 'suggest', v: boolean) => write((u) => ({ ...u, ai: { ...(u.ai ?? {}), [k]: v } }), false);
  const found = useMemo(() => (ai.read && (open || ai.suggest) ? texts.flatMap((t) => t.split(/(?<=[.!?…])\s+|\n/)).map((s) => s.trim()).filter((s) => s.length > 6 && s.length < 160 && TODO.test(s) && !done.includes(s)).slice(0, 6) : []), [texts, open, ai.read, ai.suggest, done]);
  const words = texts.join(' ').split(/\s+/).filter(Boolean).length;
  return (
    <section className="glass panel yardim"><div className="panel-head"><h2>Smart help</h2></div>
      <div className="izin"><span><b>May read this page</b><small>Only when you turn it on</small></span><Switch checked={!!ai.read} label="May read this page" onChange={(v: boolean) => set('read', v)} /></div>
      <div className="izin"><span><b>May suggest things to me</b><small>A separate permission, off whenever you like</small></span><Switch checked={!!ai.suggest} label="May suggest things to me" onChange={(v: boolean) => set('suggest', v)} /></div>
      {found.length > 0 && <div className="todo">{found.map((s) => <div key={s} className="todo-row two"><span className="todo-t no-i18n">{s}</span><button type="button" className="btn btn-glass btn-sm" onClick={async () => { try { await save.mutateAsync({ title: s.replace(/[.!…]+$/, '').slice(0, 200) }); setDone((d) => [...d, s]); toast.ok('Added to your tasks'); } catch (x) { toast.fail(x); } }}><ListPlus size={14} />Add</button><button type="button" className="icon-only" aria-label="Not now" onClick={() => setDone((d) => [...d, s])}><X size={14} /></button></div>)}</div>}
      {open && !found.length && <p className="small">{words ? 'Nothing on this page looks like a task.' : 'The page is still empty.'}</p>}
      <p className="small muted">{ai.read || ai.suggest ? 'It works on this device. Nothing is sent anywhere.' : 'Both are off. What you write stays with you.'}</p>
      <button type="button" className="btn btn-primary" onClick={() => { if (!ai.read) set('read', true); setOpen(true); }}><Wand2 size={15} />{ai.read ? 'Tidy this page' : 'Allow and tidy'}</button>
    </section>
  );
}
