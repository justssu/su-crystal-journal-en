// Editör üst araç çubuğu: blok türü, biçim, renk, liste, ekle menüsü, geri al, blok işlemleri ve kişiselleştirme.
// "/" yazmaya gerek yok: her şey burada tıklanarak seçilir. Ayarlar profiles.ui_prefs.editor içinde (cihazlar arası).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown, ArrowUp, Baseline, Bold, Check, ChevronDown, Code, Columns2, Copy, Highlighter, IndentDecrease, IndentIncrease, Italic, Link2, List,
  ListChecks, ListOrdered, MoreHorizontal, Plus, Redo2, Search, Settings2, Strikethrough, Trash2, Underline, Undo2, Unlink, X, ChevronRight, type LucideIcon,
} from 'lucide-react';
import type { BlockType } from '../../lib/types';
import { useProfile } from '../../lib/data';
import { usePrefsWriter } from '../../lib/ui';
import { BG_COLORS, HL_COLORS, PRESETS, TEXT_COLORS, type Preset } from './blockParts';

export interface EditorPrefs {
  font?: 'sans' | 'serif' | 'rounded' | 'mono' | 'script'; size?: 's' | 'm' | 'l' | 'xl'; spacing?: 'compact' | 'cozy' | 'airy'; width?: 'comfort' | 'wide';
  toolbar?: boolean; bubble?: boolean; quick?: boolean; tools?: string[]; lastColor?: string; lastHl?: string;
}
export const ALL_TOOLS: [string, string][] = [
  ['type', 'Block type'], ['b', 'Bold'], ['i', 'Italic'], ['u', 'Underline'], ['s', 'Strikethrough'], ['code', 'Inline code'], ['link', 'Link'],
  ['color', 'Text color'], ['hl', 'Highlight'], ['lists', 'Lists & to-do'], ['insert', 'Insert'], ['undo', 'Undo / redo'], ['block', 'Block actions'],
];
export const DEFAULT_TOOLS = ['type', 'b', 'i', 'u', 's', 'code', 'link', 'color', 'hl', 'lists', 'insert', 'block'];
export function useEditorPrefs(): [EditorPrefs, (p: Partial<EditorPrefs>) => void] {
  const ui = useProfile().data?.ui_prefs ?? {};
  const write = usePrefsWriter();
  return [ui.editor ?? {}, (p) => write((u) => ({ ...u, editor: { ...(u.editor ?? {}), ...p } }))];
}

const hold = (e: { preventDefault: () => void }) => e.preventDefault();
type MenuItem = [BlockType, string, LucideIcon, string];
export type Fmt2 = 'b' | 'i' | 'u' | 's' | 'code' | 'unlink' | { link: string } | { color: string } | { hl: string };
export interface BarState { type: BlockType | null; b: boolean; i: boolean; u: boolean; s: boolean; code: boolean; link: boolean; hasSel: boolean; isText: boolean }

const TYPE_ORDER: BlockType[] = ['text', 'h1', 'h2', 'h3', 'bullet', 'numbered', 'todo', 'toggle', 'quote', 'callout', 'code'];
const SHORT: Partial<Record<BlockType, string>> = { text: '⌘⌥0', h1: '⌘⌥1', h2: '⌘⌥2', h3: '⌘⌥3', todo: '⌘⌥4', bullet: '⌘⌥5', numbered: '⌘⌥6', toggle: '⌘⌥7', code: '⌘⌥8', quote: '⌘⌥9' };
export const SHORTCUT_TYPES: Record<string, BlockType> = { '0': 'text', '1': 'h1', '2': 'h2', '3': 'h3', '4': 'todo', '5': 'bullet', '6': 'numbered', '7': 'toggle', '8': 'code', '9': 'quote' };
const CATS: [string, BlockType[]][] = [
  ['Basic', ['text', 'h1', 'h2', 'h3', 'bullet', 'numbered', 'todo', 'toggle', 'quote', 'callout', 'code', 'divider']],
  ['Media', ['image', 'file', 'embed', 'link', 'drawing']],
  ['Smart', ['table', 'task', 'subpage' as BlockType, 'page', 'view', 'synced', 'button']],
];
const DESC: Partial<Record<string, string>> = {
  text: 'Plain writing', h1: 'Big section title', h2: 'Medium title', h3: 'Small title', bullet: 'Simple list', numbered: 'Ordered steps', todo: 'Checkbox to tick off',
  toggle: 'Hide content inside', quote: 'Quote or excerpt', callout: 'Highlighted note', code: 'Monospace snippet', divider: 'Visual separator',
  image: 'Upload or pick a photo', file: 'Attach a document', embed: 'YouTube, Spotify, maps…', link: 'Link preview card', drawing: 'Draw with finger or pen',
  table: 'Rows and columns', task: 'Link an existing task', subpage: 'New page inside this one', page: 'Link to another page', view: 'Live table / board of any list',
  synced: 'Live copy of another block', button: 'One click adds tasks or a template',
};

function Pop({ children, onClose, wide, right }: { children: ReactNode; onClose: () => void; wide?: boolean; right?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.eb-btn.open')) onClose(); };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const t = setTimeout(() => { document.addEventListener('mousedown', h); document.addEventListener('touchstart', h); document.addEventListener('keydown', k); });
    return () => { clearTimeout(t); document.removeEventListener('mousedown', h); document.removeEventListener('touchstart', h); document.removeEventListener('keydown', k); };
  }, [onClose]);
  return <div className={`eb-pop${wide ? ' wide' : ''}${right ? ' right' : ''}`} ref={ref} role="menu">{children}</div>;
}

const coarse = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
export function InsertMenu({ menu, onPick, onPreset, recent, autoFocus = !coarse() }: { menu: MenuItem[]; onPick: (t: BlockType) => void; onPreset?: (p: Preset) => void; recent?: BlockType[]; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const byType = useMemo(() => new Map(menu.map((m) => [m[0], m])), [menu]);
  const flat = useMemo(() => {
    const n = q.trim().toLocaleLowerCase('en');
    return n ? menu.filter(([t, l, , a]) => `${l} ${a} ${DESC[t] ?? ''}`.toLocaleLowerCase('en').includes(n)) : [];
  }, [q, menu]);
  useEffect(() => setSel(0), [q]);
  const Item = ({ m, on }: { m: MenuItem; on?: boolean }) => { const [t, l, I] = m; return (
    <button type="button" role="menuitem" className={`im-it${on ? ' on' : ''}`} onMouseDown={hold} onClick={() => onPick(t)}>
      <span className="im-ic"><I size={17} /></span><span className="im-tx"><b>{l}</b><small>{DESC[t] ?? ''}</small></span>
    </button>
  ); };
  const rec = (recent ?? []).map((t) => byType.get(t)).filter(Boolean).slice(0, 4) as MenuItem[];
  return (
    <div className="im">
      <label className="im-search"><Search size={14} /><input id="im-q" autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search blocks…" aria-label="Search blocks"
        onKeyDown={(e) => {
          if (!flat.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((x) => Math.min(x + 1, flat.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((x) => Math.max(x - 1, 0)); }
          if (e.key === 'Enter') { e.preventDefault(); onPick(flat[sel][0]); }
        }} /></label>
      {q.trim() ? (
        <div className="im-list">{flat.length ? flat.map((m, k) => <Item key={m[0]} m={m} on={k === sel} />) : <p className="small muted" style={{ padding: 8 }}>No block matches “{q}”.</p>}</div>
      ) : (
        <div className="im-cats">
          {!!rec.length && <><span className="bm-cap">Recent</span><div className="im-grid">{rec.map((m) => <Item key={'r' + m[0]} m={m} />)}</div></>}
          {CATS.map(([cat, ts]) => (
            <div key={cat}><span className="bm-cap">{cat}</span><div className="im-grid">{ts.map((t) => byType.get(t)).filter(Boolean).map((m) => <Item key={m![0]} m={m!} />)}</div></div>
          ))}
          {onPreset && <><span className="bm-cap">Layouts</span><div className="im-presets">{PRESETS.map(([p, l, I]) => <button key={p} type="button" className="im-pre" onMouseDown={hold} onClick={() => onPreset(p)}><I size={18} /><span>{l}</span></button>)}</div></>}
        </div>
      )}
    </div>
  );
}

export interface BarActions {
  type: (t: BlockType) => void; fmt: (f: Fmt2) => void; blockColor: (c: string) => void; blockBg: (c: string) => void;
  insert: (t: BlockType) => void; preset: (p: Preset) => void; undo: () => void; redo: () => void;
  indent: (d: 1 | -1) => void; move: (d: 1 | -1) => void; duplicate: () => void; remove: () => void; columns: () => void;
}

export function EditorBar({ st, a, menu, recent, prefs, setPrefs, extra }: { st: BarState; a: BarActions; menu: MenuItem[]; recent: BlockType[]; prefs: EditorPrefs; setPrefs: (p: Partial<EditorPrefs>) => void; extra?: ReactNode }) {
  const [pop, setPop] = useState<'' | 'type' | 'color' | 'hl' | 'insert' | 'block' | 'link' | 'settings'>('');
  const [url, setUrl] = useState('');
  const saved = useRef<Range | null>(null);
  const tools = new Set(prefs.tools ?? DEFAULT_TOOLS);
  const byType = new Map(menu.map((m) => [m[0], m]));
  const cur = st.type && byType.get(st.type);
  const CurI = cur ? cur[2] : ChevronRight;
  const toggle = (p: typeof pop) => setPop((x) => (x === p ? '' : p));
  const keepSel = () => { const s = window.getSelection(); saved.current = s && s.rangeCount ? s.getRangeAt(0).cloneRange() : null; };
  const restoreSel = () => { const s = window.getSelection(); if (saved.current && s) { s.removeAllRanges(); s.addRange(saved.current); } };
  const B = ({ id, label, icon: I, on, onClick, kbd, disabled }: { id: string; label: string; icon: LucideIcon; on?: boolean; onClick: () => void; kbd?: string; disabled?: boolean }) => (
    <button type="button" className={`eb-btn${on ? ' on' : ''}${pop === id ? ' open' : ''}`} aria-label={label} aria-pressed={on} title={kbd ? `${label} (${kbd})` : label} disabled={disabled} onMouseDown={hold} onClick={onClick}><I size={16} /></button>
  );
  const dis = !st.type;
  return (
    <div className="eb" role="toolbar" aria-label="Editor toolbar" onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('input, select')) hold(e); }}>
      {tools.has('type') && (
        <div className="eb-g">
          <button type="button" className={`eb-type${pop === 'type' ? ' open' : ''}`} disabled={dis} onMouseDown={hold} onClick={() => toggle('type')} aria-haspopup="menu" aria-expanded={pop === 'type'} title="Turn into">
            <CurI size={15} /><span>{cur ? cur[1] : 'Block'}</span><ChevronDown size={13} />
          </button>
          {pop === 'type' && (
            <Pop onClose={() => setPop('')}>
              {TYPE_ORDER.map((t) => byType.get(t)).filter(Boolean).map((m) => { const [t, l, I] = m!; return (
                <button key={t} type="button" role="menuitemradio" aria-checked={st.type === t} className={`eb-mi${st.type === t ? ' on' : ''}`} onMouseDown={hold} onClick={() => { setPop(''); a.type(t); }}>
                  <I size={15} /><span>{l}</span>{st.type === t ? <Check size={13} /> : <kbd>{SHORT[t]}</kbd>}
                </button>
              ); })}
            </Pop>
          )}
        </div>
      )}
      {(tools.has('b') || tools.has('i') || tools.has('u') || tools.has('s') || tools.has('code') || tools.has('link')) && (
        <div className="eb-g">
          {tools.has('b') && <B id="b" label="Bold" icon={Bold} on={st.b} kbd="⌘B" disabled={!st.isText} onClick={() => a.fmt('b')} />}
          {tools.has('i') && <B id="i" label="Italic" icon={Italic} on={st.i} kbd="⌘I" disabled={!st.isText} onClick={() => a.fmt('i')} />}
          {tools.has('u') && <B id="u" label="Underline" icon={Underline} on={st.u} kbd="⌘U" disabled={!st.isText} onClick={() => a.fmt('u')} />}
          {tools.has('s') && <B id="s" label="Strikethrough" icon={Strikethrough} on={st.s} kbd="⌘⇧S" disabled={!st.isText} onClick={() => a.fmt('s')} />}
          {tools.has('code') && <B id="code" label="Inline code" icon={Code} on={st.code} kbd="⌘E" disabled={!st.isText || !st.hasSel} onClick={() => a.fmt('code')} />}
          {tools.has('link') && (
            <div className="eb-g0">
              <B id="link" label={st.link ? 'Remove link' : 'Link'} icon={st.link ? Unlink : Link2} on={st.link} kbd="⌘K" disabled={!st.isText || (!st.hasSel && !st.link)}
                onClick={() => { if (st.link) { a.fmt('unlink'); return; } keepSel(); setUrl(''); toggle('link'); }} />
              {pop === 'link' && (
                <Pop onClose={() => setPop('')}>
                  <form className="eb-link" onSubmit={(e) => { e.preventDefault(); let v = url.trim(); if (!v) return; if (!/^(https?:\/\/|\/)/i.test(v)) v = 'https://' + v; restoreSel(); a.fmt({ link: v }); setPop(''); }}>
                    <Link2 size={14} /><input id="eb-url" autoFocus className="input" placeholder="Paste or type a link…" value={url} onChange={(e) => setUrl(e.target.value)} />
                    <button type="submit" className="btn btn-primary btn-sm"><Check size={13} />Add</button>
                  </form>
                </Pop>
              )}
            </div>
          )}
        </div>
      )}
      {(tools.has('color') || tools.has('hl')) && (
        <div className="eb-g">
          {tools.has('color') && (
            <div className="eb-g0">
              <button type="button" className={`eb-btn eb-split${pop === 'color' ? ' open' : ''}`} disabled={dis} aria-label="Text color" title={st.hasSel ? 'Color the selected text' : 'Color the whole block'} onMouseDown={hold} onClick={() => toggle('color')}>
                <Baseline size={16} /><span className="eb-bar" style={{ background: prefs.lastColor || 'var(--ink-900)' }} />
              </button>
              {pop === 'color' && (
                <Pop onClose={() => setPop('')}>
                  <span className="bm-cap">{st.hasSel ? 'Selected text' : 'Whole block'} · text</span>
                  <div className="eb-sw">{TEXT_COLORS.map((c) => <button key={c || 'd'} type="button" className="eb-swb" aria-label={c ? `Text ${c}` : 'Default color'} style={{ color: c || 'var(--ink-900)' }} onMouseDown={hold} onClick={() => { setPop(''); if (c) setPrefs({ lastColor: c }); if (st.hasSel) a.fmt({ color: c }); else a.blockColor(c); }}>{c ? 'A' : <X size={13} />}</button>)}</div>
                  <span className="bm-cap">{st.hasSel ? 'Selected text' : 'Whole block'} · background</span>
                  <div className="eb-sw">{(st.hasSel ? ['', ...HL_COLORS] : BG_COLORS).map((c) => <button key={c || 'n'} type="button" className="eb-swb" aria-label={c ? `Background ${c}` : 'No background'} style={{ background: c || '#fff' }} onMouseDown={hold} onClick={() => { setPop(''); if (st.hasSel) a.fmt({ hl: c }); else a.blockBg(c); }}>{c ? '' : <X size={13} />}</button>)}</div>
                </Pop>
              )}
            </div>
          )}
          {tools.has('hl') && <B id="hl" label="Highlight" icon={Highlighter} kbd="⌘⇧H" disabled={!st.isText || !st.hasSel} onClick={() => a.fmt({ hl: prefs.lastHl || HL_COLORS[0] })} />}
        </div>
      )}
      {tools.has('lists') && (
        <div className="eb-g">
          <B id="bl" label="Bulleted list" icon={List} on={st.type === 'bullet'} kbd="⌘⌥5" disabled={dis} onClick={() => a.type(st.type === 'bullet' ? 'text' : 'bullet')} />
          <B id="nl" label="Numbered list" icon={ListOrdered} on={st.type === 'numbered'} kbd="⌘⌥6" disabled={dis} onClick={() => a.type(st.type === 'numbered' ? 'text' : 'numbered')} />
          <B id="tl" label="To-do" icon={ListChecks} on={st.type === 'todo'} kbd="⌘⌥4" disabled={dis} onClick={() => a.type(st.type === 'todo' ? 'text' : 'todo')} />
        </div>
      )}
      {tools.has('insert') && (
        <div className="eb-g eb-static">
          <button type="button" className={`eb-ins${pop === 'insert' ? ' open' : ''}`} onMouseDown={hold} onClick={() => toggle('insert')} aria-haspopup="menu" aria-expanded={pop === 'insert'}><Plus size={15} /><span>Insert</span></button>
          {pop === 'insert' && <Pop onClose={() => setPop('')} wide><InsertMenu menu={menu} recent={recent} onPick={(t) => { setPop(''); a.insert(t); }} onPreset={(p) => { setPop(''); a.preset(p); }} /></Pop>}
        </div>
      )}
      {tools.has('undo') && (
        <div className="eb-g">
          <B id="undo" label="Undo" icon={Undo2} kbd="⌘Z" onClick={a.undo} />
          <B id="redo" label="Redo" icon={Redo2} kbd="⌘⇧Z" onClick={a.redo} />
        </div>
      )}
      {tools.has('block') && (
        <div className="eb-g">
          <B id="block" label="Block actions" icon={MoreHorizontal} disabled={dis} onClick={() => toggle('block')} />
          {pop === 'block' && (
            <Pop onClose={() => setPop('')} right>
              {([[IndentIncrease, 'Indent', 'Tab', () => a.indent(1)], [IndentDecrease, 'Outdent', '⇧Tab', () => a.indent(-1)], [ArrowUp, 'Move up', '⌘⇧↑', () => a.move(-1)], [ArrowDown, 'Move down', '⌘⇧↓', () => a.move(1)], [Columns2, 'Add a column beside', '', a.columns], [Copy, 'Duplicate', '', a.duplicate], [Trash2, 'Delete block', '', a.remove]] as [LucideIcon, string, string, () => void][])
                .map(([I, l, k, f]) => <button key={l} type="button" className="eb-mi" onMouseDown={hold} onClick={() => { setPop(''); f(); }}><I size={15} /><span>{l}</span>{k && <kbd>{k}</kbd>}</button>)}
            </Pop>
          )}
        </div>
      )}
      <span className="eb-sp" />
      {extra}
      <div className="eb-g">
        <B id="settings" label="Customize editor" icon={Settings2} onClick={() => toggle('settings')} />
        {pop === 'settings' && <Pop onClose={() => setPop('')} right><EditorSettings prefs={prefs} setPrefs={setPrefs} /></Pop>}
      </div>
    </div>
  );
}

export function EditorSettings({ prefs, setPrefs }: { prefs: EditorPrefs; setPrefs: (p: Partial<EditorPrefs>) => void }) {
  const tools = new Set(prefs.tools ?? DEFAULT_TOOLS);
  const Seg = <K extends keyof EditorPrefs>({ k, opts, def }: { k: K; opts: [NonNullable<EditorPrefs[K]>, string][]; def: NonNullable<EditorPrefs[K]> }) => (
    <div className="es-seg" role="radiogroup">{opts.map(([v, l]) => <button key={String(v)} type="button" role="radio" aria-checked={(prefs[k] ?? def) === v} className={(prefs[k] ?? def) === v ? 'on' : ''} onMouseDown={hold} onClick={() => setPrefs({ [k]: v } as Partial<EditorPrefs>)}>{l}</button>)}</div>
  );
  const Sw = ({ k, label }: { k: 'toolbar' | 'bubble' | 'quick'; label: string }) => (
    <label className="es-sw"><input id={`es-${k}`} type="checkbox" checked={prefs[k] !== false} onChange={(e) => setPrefs({ [k]: e.target.checked })} />{label}</label>
  );
  return (
    <div className="es">
      <span className="bm-cap">Font</span>
      <Seg k="font" def="sans" opts={[['sans', 'Sans'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Mono'], ['script', 'Script']]} />
      <span className="bm-cap">Text size</span>
      <Seg k="size" def="m" opts={[['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']]} />
      <span className="bm-cap">Line spacing</span>
      <Seg k="spacing" def="cozy" opts={[['compact', 'Compact'], ['cozy', 'Cozy'], ['airy', 'Airy']]} />
      <span className="bm-cap">Page width</span>
      <Seg k="width" def="wide" opts={[['comfort', 'Comfortable'], ['wide', 'Full width']]} />
      <span className="bm-cap">Helpers</span>
      <Sw k="toolbar" label="Show this toolbar" />
      <Sw k="bubble" label="Formatting bubble when selecting text" />
      <Sw k="quick" label="Quick picks on empty lines" />
      <span className="bm-cap">Toolbar buttons</span>
      <div className="es-tools">{ALL_TOOLS.map(([k, l]) => <label key={k} className="es-sw"><input id={`es-t-${k}`} type="checkbox" checked={tools.has(k)} onChange={() => { const n = new Set(tools); if (n.has(k)) n.delete(k); else n.add(k); setPrefs({ tools: ALL_TOOLS.map((t) => t[0]).filter((x) => n.has(x)) }); }} />{l}</label>)}</div>
    </div>
  );
}

/** Boş satıra odaklanınca: en sık kullanılan bloklar tek tıkla. */
export function QuickPicks({ menu, onPick, onMore }: { menu: MenuItem[]; onPick: (t: BlockType) => void; onMore: () => void }) {
  const want: BlockType[] = ['h1', 'h2', 'bullet', 'todo', 'toggle', 'image', 'table'];
  const by = new Map(menu.map((m) => [m[0], m]));
  return (
    <div className="qp" role="toolbar" aria-label="Quick blocks" onMouseDown={hold}>
      {want.map((t) => by.get(t)).filter(Boolean).map((m) => { const [t, l, I] = m!; return <button key={t} type="button" className="qp-b" title={l} aria-label={l} onMouseDown={hold} onClick={() => onPick(t)}><I size={14} /></button>; })}
      <button type="button" className="qp-b" title="More blocks" aria-label="More blocks" onMouseDown={hold} onClick={onMore}><Plus size={14} /></button>
    </div>
  );
}
