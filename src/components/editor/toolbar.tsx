// The editor's tools: one short line of buttons. What is used all the time stands in it, everything else waits in four little windows:
// Aa (how the words look), colours, + (put something on the page) and ⋯ (this block, and the look of the page).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Baseline, Bold, CaseSensitive, Check, ChevronDown, Code, Columns2, Copy, CornerUpLeft, IndentDecrease, IndentIncrease, Italic, Link2, List, ListChecks, ListOrdered, Mic, MoreHorizontal, Move, Plus, Redo2, Search, Settings2, SquareDashedMousePointer, Strikethrough, Trash2, Underline, Undo2, X, type LucideIcon } from 'lucide-react';
import { canTalk, useKonus } from '../../su19/konus';
import { GlassLayer } from '../../su19/parts';
import type { BlockType } from '../../lib/types';
import { useProfile } from '../../lib/data';
import { usePrefsWriter } from '../../lib/ui';
import { Acilir, birakma } from '../Acilir';
import { BG_COLORS, HL_COLORS, PRESETS, TEXT_COLORS, type Preset } from './blockParts';

export interface EditorPrefs { font?: 'sans' | 'serif' | 'rounded' | 'mono' | 'script'; size?: 's' | 'm' | 'l' | 'xl'; spacing?: 'compact' | 'cozy' | 'airy'; width?: 'comfort' | 'wide'; lastHl?: string }
export function useEditorPrefs(): [EditorPrefs, (p: Partial<EditorPrefs>) => void] {
  const ui = useProfile().data?.ui_prefs ?? {};
  const write = usePrefsWriter();
  return [ui.editor ?? {}, (p) => write((u) => ({ ...u, editor: { ...(u.editor ?? {}), ...p } }))];
}

export type MenuItem = [BlockType, string, LucideIcon, string];
export type Fmt2 = 'b' | 'i' | 'u' | 's' | 'code' | 'unlink' | 'link' | { link: string } | { color: string } | { hl: string };
export interface BarState { type: BlockType | null; b: boolean; i: boolean; u: boolean; s: boolean; code: boolean; link: boolean; hasSel: boolean; isText: boolean; free: boolean; canFree: boolean }
export const SHORTCUT_TYPES: Record<string, BlockType> = { '0': 'text', '1': 'h1', '2': 'h2', '3': 'h3', '4': 'todo', '5': 'bullet', '6': 'numbered', '7': 'toggle', '8': 'code', '9': 'quote' };
const STYLES: BlockType[] = ['h1', 'h2', 'h3', 'text', 'quote', 'callout', 'toggle', 'code'];
const LISTS: BlockType[] = ['todo', 'bullet', 'numbered'];

// ── + : put something on the page ──
const MOST: BlockType[] = ['image', 'todo', 'bullet', 'h1', 'table', 'drawing', 'ses' as BlockType, 'file'];
const CATS: [string, BlockType[]][] = [
  ['Writing', ['text', 'h1', 'h2', 'h3', 'todo', 'bullet', 'numbered', 'quote', 'callout', 'toggle', 'divider', 'code']],
  ['Pictures, sound and files', ['image', 'drawing', 'ses' as BlockType, 'embed', 'link', 'file']],
  ['Pages and lists', ['table', 'task', 'subpage' as BlockType, 'page', 'view', 'button', 'synced']],
];
const SAY: Partial<Record<string, string>> = {
  text: 'Plain writing', h1: 'The biggest words', h2: 'Starts a part', h3: 'Starts a small part', bullet: 'A simple list', numbered: 'Steps in order', todo: 'Boxes to tick off',
  toggle: 'Folds away what is under it', quote: 'Someone’s words', callout: 'A note that stands out', code: 'Letters of equal width', divider: 'Separates two parts',
  image: 'From your device or gallery', file: 'Attach a document', ses: 'Keeps the sound itself', embed: 'YouTube, Spotify, a map', link: 'A web page as a card', drawing: 'With mouse, finger or pen',
  table: 'Rows and columns', task: 'One of your tasks', subpage: 'A new page inside this one', page: 'To one of your pages', view: 'Your tasks, works or people as a table',
  synced: 'The same block in two places', button: 'Adds tasks or a text with one click',
};
export function InsertMenu({ menu, onPick, onPreset }: { menu: MenuItem[]; onPick: (t: BlockType) => void; onPreset?: (p: Preset) => void }) {
  const [q, setQ] = useState(''), [sel, setSel] = useState(0);
  const by = useMemo(() => new Map(menu.map((m) => [m[0], m])), [menu]), of = (ts: BlockType[]) => ts.map((t) => by.get(t)).filter(Boolean) as MenuItem[];
  const flat = useMemo(() => ara(menu, q), [q, menu]);
  useEffect(() => setSel(0), [q]);
  const item = ([t, l, I]: MenuItem, on = false) => <button key={t} type="button" className={`ek-s${on ? ' on' : ''}`} onClick={() => onPick(t)}><I size={18} /><span><b>{l}</b><small>{SAY[t] ?? ''}</small></span></button>;
  return (
    <>
      <label className="ek-ara"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What would you like to add?" aria-label="What would you like to add?" onKeyDown={(e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setSel((x) => Math.min(x + 1, flat.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setSel((x) => Math.max(x - 1, 0)); }
        if (e.key === 'Enter' && q.trim() && flat[sel]) { e.preventDefault(); onPick(flat[sel][0]); }
      }} /></label>
      <div className="ac-ic">
        {q.trim() ? (flat.length ? <div className="ek-l">{flat.map((m, k) => item(m, k === sel))}</div> : <p className="ac-bos">Nothing by that name. Try “picture”, “list” or “table”.</p>) : <>
          <div className="ek-cok">{of(MOST).map(([t, l, I]) => <button key={t} type="button" onClick={() => onPick(t)}><I size={22} /><span>{l}</span></button>)}</div>
          {CATS.map(([c, ts]) => <div key={c}><b className="ac-b">{c}</b><div className="ek-l">{of(ts).map((m) => item(m))}</div></div>)}
          {onPreset && <div><b className="ac-b">Side by side</b><div className="ek-l">{PRESETS.map(([p, l, I]) => <button key={p} type="button" className="ek-s" onClick={() => onPreset(p)}><I size={18} /><span><b>{l}</b></span></button>)}</div></div>}
        </>}
      </div>
    </>
  );
}
/** blocks whose name, meaning or nickname (also the Turkish one) holds the word */
export function ara(menu: MenuItem[], q: string) {
  const n = q.trim().toLocaleLowerCase('tr'), e = q.trim().toLocaleLowerCase('en'); if (!n) return menu;
  return menu.filter(([t, l, , a]) => { const s = `${l} ${a} ${SAY[t] ?? ''}`; return s.toLocaleLowerCase('en').includes(e) || s.toLocaleLowerCase('tr').includes(n); });
}

// ── the line of tools ──
export interface BarActions {
  type: (t: BlockType) => void; fmt: (f: Fmt2) => void; blockColor: (c: string) => void; blockBg: (c: string) => void; insert: (t: BlockType) => void; preset: (p: Preset) => void;
  undo?: () => void; redo?: () => void; canUndo?: boolean; canRedo?: boolean; select: () => void;
  indent: (d: 1 | -1) => void; move: (d: 1 | -1) => void; duplicate: () => void; remove: () => void; columns: () => void; free: () => void; back: () => void;
}
export const Dug = ({ label, icon: I, on, onClick, kbd, disabled, cls = '' }: { label: string; icon: LucideIcon; on?: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; kbd?: string; disabled?: boolean; cls?: string }) => (
  <button type="button" className={`eb-btn${on ? ' on' : ''} ${cls}`} aria-label={label} aria-pressed={on} title={kbd ? `${label} (${kbd})` : label} disabled={disabled} onMouseDown={birakma} onClick={onClick}><I size={18} /></button>
);
type Acik = { k: 'aa' | 'renk' | 'ek' | 'blok'; el: HTMLElement } | null;

export function EditorBar({ st, a, menu, prefs, setPrefs, sayfa }: { st: BarState; a: BarActions; menu: MenuItem[]; prefs: EditorPrefs; setPrefs: (p: Partial<EditorPrefs>) => void; /** a page (not the paper of the journal, which has its own microphone and undo) */ sayfa?: boolean }) {
  const [acik, setAcik] = useState<Acik>(null), [gorunum, setGorunum] = useState(false), sec = useRef<Range | null>(null);
  const ac = (k: NonNullable<Acik>['k']) => (e: React.MouseEvent<HTMLButtonElement>) => { const s = getSelection(); sec.current = s?.rangeCount ? s.getRangeAt(0).cloneRange() : null; setGorunum(false); setAcik(acik?.k === k ? null : { k, el: e.currentTarget }); };
  const kapat = () => setAcik(null), geri = () => { const s = getSelection(); if (sec.current && s && !s.rangeCount) s.addRange(sec.current); };
  const cur = menu.find((m) => m[0] === st.type), dis = !st.type, B = (label: string, icon: LucideIcon, f: 'b' | 'i' | 'u' | 's', kbd: string, cls = '') => <Dug label={label} icon={icon} on={st[f]} kbd={kbd} cls={cls} disabled={!st.isText} onClick={() => { geri(); a.fmt(f); }} />;
  // spoken words go where the caret is, or to the end of the last line
  const konus = useKonus((t) => { let el = document.activeElement as HTMLElement | null; if (!el?.isContentEditable) { el = [...document.querySelectorAll<HTMLElement>('.main .blocks [contenteditable="true"]')].pop() ?? null; if (!el) return; el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); } document.execCommand('insertText', false, `${(el.textContent ?? '').trim() ? ' ' : ''}${t}`); });
  const mi = (I: LucideIcon, l: string, f: () => void, k?: string, off?: boolean) => <button key={l} type="button" className="ac-s" disabled={off} onClick={() => { kapat(); f(); }}><I size={17} /><span>{l}</span>{k && <kbd>{k}</kbd>}</button>;
  return (
    <div className="eb" role="toolbar" aria-label="Writing tools">{sayfa && <GlassLayer />}
      <button type="button" className="eb-btn eb-aa" aria-label="How the words look" title="How the words look" aria-expanded={acik?.k === 'aa'} disabled={dis} onMouseDown={birakma} onClick={ac('aa')}><CaseSensitive size={20} /><span className="eb-ad">{cur ? cur[1] : 'Text'}</span><ChevronDown size={14} /></button>
      {B('Bold', Bold, 'b', '⌘B', 'eb-genis')}{B('Italic', Italic, 'i', '⌘I', 'eb-genis')}{B('Underline', Underline, 'u', '⌘U', 'eb-genis')}
      <Dug label="Colours" icon={Baseline} disabled={dis} onClick={ac('renk')} />
      <Dug label="Checklist" icon={ListChecks} on={st.type === 'todo'} kbd="⌘⌥4" disabled={!st.isText} cls={sayfa ? 'eb-dar' : ''} onClick={() => a.type(st.type === 'todo' ? 'text' : 'todo')} />
      <Dug label="Bulleted list" icon={List} on={st.type === 'bullet'} kbd="⌘⌥5" disabled={!st.isText} cls="eb-orta" onClick={() => a.type(st.type === 'bullet' ? 'text' : 'bullet')} />
      <button type="button" className="eb-btn eb-ek" aria-label="Add to the page" title="Add to the page" aria-expanded={acik?.k === 'ek'} onMouseDown={birakma} onClick={ac('ek')}><Plus size={18} /><span className="eb-ad">Add</span></button>
      {canTalk && <button type="button" {...konus.bind} className={`eb-btn mik-b${konus.on ? ' on' : ''}`} aria-label="Say it" title="Say it"><Mic size={18} /></button>}
      <span className="eb-sp" />
      {a.undo && <><Dug label="Undo" icon={Undo2} kbd="⌘Z" disabled={!a.canUndo} onClick={a.undo} /><Dug label="Redo" icon={Redo2} kbd="⌘⇧Z" disabled={!a.canRedo} cls="eb-orta" onClick={a.redo!} /></>}
      <Dug label="More" icon={MoreHorizontal} onClick={ac('blok')} />

      {acik?.k === 'aa' && <Acilir yer={acik.el} onClose={kapat} label="How the words look" en={320}><div className="ac-ic">
        <div className="ac-d">{B('Bold', Bold, 'b', '⌘B')}{B('Italic', Italic, 'i', '⌘I')}{B('Underline', Underline, 'u', '⌘U')}{B('Strikethrough', Strikethrough, 's', '⌘⇧S')}<Dug label="Link" icon={Link2} on={st.link} kbd="⌘K" disabled={!st.isText || (!st.hasSel && !st.link)} onClick={() => { kapat(); geri(); a.fmt(st.link ? 'unlink' : 'link'); }} /><Dug label="Letters of equal width" icon={Code} on={st.code} kbd="⌘E" disabled={!st.isText || !st.hasSel} onClick={() => { geri(); a.fmt('code'); }} /></div>
        {STYLES.map((t) => menu.find((m) => m[0] === t)!).map(([t, l, I]) => <button key={t} type="button" className={`ac-s ac-${t}`} aria-pressed={st.type === t} onClick={() => { kapat(); a.type(t); }}><I size={17} /><span>{l}</span>{st.type === t && <Check size={16} />}</button>)}
        <div className="ac-d">{LISTS.map((t) => <Dug key={t} label={menu.find((m) => m[0] === t)![1]} icon={t === 'todo' ? ListChecks : t === 'bullet' ? List : ListOrdered} on={st.type === t} onClick={() => { kapat(); a.type(st.type === t ? 'text' : t); }} />)}<Dug label="Further out" icon={IndentDecrease} kbd="⇧Tab" onClick={() => a.indent(-1)} /><Dug label="Further in" icon={IndentIncrease} kbd="Tab" onClick={() => a.indent(1)} /></div>
      </div></Acilir>}
      {acik?.k === 'renk' && <Acilir yer={acik.el} onClose={kapat} label="Colours" en={352}><div className="ac-ic"><Renkler sec={st.hasSel} onText={(c) => { kapat(); geri(); if (st.hasSel) a.fmt({ color: c }); else a.blockColor(c); }} onBg={(c) => { kapat(); geri(); if (st.hasSel) a.fmt({ hl: c }); else a.blockBg(c); }} /></div></Acilir>}
      {acik?.k === 'ek' && <Acilir yer={acik.el} onClose={kapat} label="Add to the page" en={440}><InsertMenu menu={menu} onPick={(t) => { kapat(); a.insert(t); }} onPreset={(p) => { kapat(); a.preset(p); }} /></Acilir>}
      {acik?.k === 'blok' && <Acilir yer={acik.el} onClose={kapat} label="More" en={290}><div className="ac-ic">{gorunum ? <Gorunum prefs={prefs} setPrefs={setPrefs} sayfa={sayfa} /> : <>
        {st.type && <>
          {st.canFree && (st.free ? mi(CornerUpLeft, 'Put back among the lines', a.back) : mi(Move, 'Lay it freely on the page', a.free))}
          {mi(ArrowUp, 'Move up', () => a.move(-1), '⌘⇧↑')}{mi(ArrowDown, 'Move down', () => a.move(1), '⌘⇧↓')}
          {!st.free && mi(Columns2, 'Add a column beside', a.columns)}{mi(Copy, 'Duplicate', a.duplicate)}{mi(Trash2, 'Delete', a.remove)}<hr />
        </>}
        {mi(SquareDashedMousePointer, 'Choose several', a.select)}
        <button type="button" className="ac-s" onClick={() => setGorunum(true)}><Settings2 size={17} /><span>Look of the page</span></button>
      </>}</div></Acilir>}
    </div>
  );
}

export function Renkler({ sec, onText, onBg }: { sec: boolean; onText: (c: string) => void; onBg: (c: string) => void }) {
  return <>
    <b className="ac-b">{sec ? 'Chosen words' : 'All words of this block'}</b>
    <div className="ac-r">{TEXT_COLORS.map((c) => <button key={c || 'd'} type="button" className="harf" aria-label={c ? `Text ${c}` : 'Default color'} style={{ background: c || undefined }} onClick={() => onText(c)}>A</button>)}</div>
    <b className="ac-b">{sec ? 'Behind the chosen words' : 'Behind this block'}</b>
    <div className="ac-r">{(sec ? ['', ...HL_COLORS] : BG_COLORS).map((c) => <button key={c || 'n'} type="button" aria-label={c ? `Background ${c}` : 'No background'} style={{ background: c || undefined }} onClick={() => onBg(c)}>{c ? '' : <X size={16} />}</button>)}</div>
  </>;
}
function Gorunum({ prefs, setPrefs, sayfa }: { sayfa?: boolean; prefs: EditorPrefs; setPrefs: (p: Partial<EditorPrefs>) => void }) {
  const seg = <K extends keyof EditorPrefs>(b: string, k: K, def: EditorPrefs[K], opts: [EditorPrefs[K], string][]): ReactNode => (
    <><b className="ac-b">{b}</b><div className="ac-sec" role="radiogroup" aria-label={b}>{opts.map(([v, l]) => <button key={String(v)} type="button" role="radio" aria-checked={(prefs[k] ?? def) === v} onClick={() => setPrefs({ [k]: v } as Partial<EditorPrefs>)}>{l}</button>)}</div></>
  );
  return <>
    {seg('Font', 'font', undefined, [[undefined, 'As it is'], ['sans', 'Plain'], ['serif', 'Book'], ['rounded', 'Round'], ['script', 'Handwriting'], ['mono', 'Typewriter']])}
    {seg('Size', 'size', 'm', [['s', 'Small'], ['m', 'Normal'], ['l', 'Large'], ['xl', 'Very large']])}
    {seg('Space between lines', 'spacing', 'cozy', [['compact', 'Tight'], ['cozy', 'Normal'], ['airy', 'Airy']])}
    {sayfa && seg('Width of the page', 'width', 'wide', [['wide', 'Whole page'], ['comfort', 'Narrow, easy to read']])}
  </>;
}
