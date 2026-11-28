// Veritabanı hücreleri: her alan türü için gösterim ve düzenleyici.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Calendar, Check, CheckSquare, CircleDot, ExternalLink, Hash, Link2, Plus, Tags, Type, X, type LucideIcon } from 'lucide-react';
import { useAllPages } from '../../lib/data';
import { ENTITIES, PALETTE, isEmpty, newOptId, titleOf, useDefMutation, useEntityRows, type Field, type PropKind, type RelTarget, type SelectOpt } from '../../lib/props';

export const KIND_ICON: Record<PropKind, LucideIcon> = { text: Type, number: Hash, select: CircleDot, multi_select: Tags, date: Calendar, checkbox: CheckSquare, url: Link2, relation: ArrowUpRight };

export const fmtDate = (v: unknown) => {
  const s = String(v ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  return new Date(`${s}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

/** İlişki başlıkları: gerekli hedef tablolar yüklenir (hook sayısı sabit). */
export interface RelIndex { title: (t: RelTarget, id: string) => string; options: (t: RelTarget) => { id: string; title: string }[] }
export function useRelIndex(targets: Iterable<RelTarget | null | undefined>): RelIndex {
  const need = new Set([...targets].filter(Boolean) as RelTarget[]);
  const t = useEntityRows(need.has('task') ? 'task' : null);
  const a = useEntityRows(need.has('artwork') ? 'artwork' : null);
  const o = useEntityRows(need.has('opportunity') ? 'opportunity' : null);
  const c = useEntityRows(need.has('contact') ? 'contact' : null);
  const p = useEntityRows(need.has('project') ? 'project' : null);
  const i = useEntityRows(need.has('idea') ? 'idea' : null);
  const pages = useAllPages();
  const usePages = need.has('page');
  return useMemo(() => {
    const src: Record<RelTarget, { id: string; title: string }[]> = {
      task: (t.data ?? []).map((r) => ({ id: r.id, title: titleOf('task', r) })),
      artwork: (a.data ?? []).map((r) => ({ id: r.id, title: titleOf('artwork', r) })),
      opportunity: (o.data ?? []).map((r) => ({ id: r.id, title: titleOf('opportunity', r) })),
      contact: (c.data ?? []).map((r) => ({ id: r.id, title: titleOf('contact', r) })),
      project: (p.data ?? []).map((r) => ({ id: r.id, title: titleOf('project', r) })),
      idea: (i.data ?? []).map((r) => ({ id: r.id, title: titleOf('idea', r) })),
      page: usePages ? (pages.data ?? []).filter((x) => !x.journal_day).map((x) => ({ id: x.id, title: `${x.icon ? `${x.icon} ` : ''}${x.title || 'Untitled'}` })) : [],
    };
    const maps = Object.fromEntries(Object.entries(src).map(([k, v]) => [k, new Map(v.map((x) => [x.id, x.title]))])) as Record<RelTarget, Map<string, string>>;
    return {
      title: (tg, id) => maps[tg]?.get(id) ?? '…',
      options: (tg) => [...src[tg]].sort((x, y) => x.title.localeCompare(y.title, 'en', { sensitivity: 'base' })),
    };
  }, [t.data, a.data, o.data, c.data, p.data, i.data, pages.data, usePages]);
}

export function Chip({ o, onRemove }: { o: { label: string; color?: string }; onRemove?: () => void }) {
  return (
    <span className="db-chip" style={{ ['--c' as string]: o.color ?? '#C4A8B8' }}>
      {o.label}
      {onRemove && <button type="button" className="db-chip-x" aria-label={`Remove ${o.label}`} onClick={(e) => { e.stopPropagation(); onRemove(); }}><X size={11} /></button>}
    </span>
  );
}

/** Salt gösterim. */
export function Value({ f, v, rel, compact }: { f: Field; v: unknown; rel: RelIndex; compact?: boolean }) {
  if (f.kind === 'checkbox') return v ? <span className="db-check on" aria-label="Checked"><Check size={13} /></span> : compact ? null : <span className="db-check" aria-label="Not checked" />;
  if (isEmpty(v)) return null;
  switch (f.kind) {
    case 'select': { const o = f.options?.find((x) => x.id === v); return <Chip o={o ?? { label: String(v) }} />; }
    case 'multi_select': return <span className="db-chips">{(v as string[]).map((id) => { const o = f.options?.find((x) => x.id === id); return <Chip key={id} o={o ?? { label: id }} />; })}</span>;
    case 'relation': return <span className="db-chips">{(v as string[]).map((id) => <span key={id} className="db-rel"><ArrowUpRight size={11} />{rel.title(f.relation_to!, id)}</span>)}</span>;
    case 'date': return <span className="db-date">{fmtDate(v)}</span>;
    case 'number': return <span className="db-num">{Number(v).toLocaleString('en-US')}</span>;
    case 'url': return <a className="db-url" href={String(v)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><ExternalLink size={12} />{String(v).replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)}</a>;
    default: return <span className="db-text">{String(v)}</span>;
  }
}

/** Düzenleyici. onDone: hücreden çıkış (tabloda). */
export function Editor({ f, v, rel, onChange, onDone, autoFocus, id }: { f: Field; v: unknown; rel: RelIndex; onChange: (v: unknown) => void; onDone?: () => void; autoFocus?: boolean; id: string }) {
  const [draft, setDraft] = useState(v == null ? '' : String(v));
  useEffect(() => { setDraft(v == null ? '' : String(v)); }, [v]);
  const ref = useRef<HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  const defs = useDefMutation();
  const commit = () => {
    const nv = f.kind === 'number' ? (draft.trim() === '' ? null : Number(draft)) : draft.trim() === '' ? null : draft;
    if (nv !== (v ?? null) && !(f.kind === 'number' && Number.isNaN(nv))) onChange(nv);
    onDone?.();
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !(f.kind === 'text' && e.shiftKey)) { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { setDraft(v == null ? '' : String(v)); onDone?.(); }
  };
  const label = `${f.name}`;
  if (f.readonly) return <Value f={f} v={v} rel={rel} />;

  switch (f.kind) {
    case 'checkbox':
      return <input id={id} ref={ref} type="checkbox" className="db-cb" checked={v === true} aria-label={label} onChange={(e) => onChange(e.target.checked)} onBlur={onDone} />;
    case 'date':
      return <input id={id} ref={ref} type="date" className="input db-in" value={draft} aria-label={label} onChange={(e) => { setDraft(e.target.value); onChange(e.target.value || null); }} onBlur={onDone} onKeyDown={keys} />;
    case 'select': {
      return (
        <OptPicker id={id} f={f} selected={isEmpty(v) ? [] : [String(v)]} single autoFocus={autoFocus} onDone={onDone}
          onPick={(x) => onChange(x)} onRemove={() => onChange(null)}
          onCreate={f.def ? async (labelTxt) => { const o = { id: newOptId(), label: labelTxt, color: PALETTE[(f.options?.length ?? 0) % PALETTE.length] }; await defs.mutateAsync({ id: f.def!.id, row: { options: [...(f.options ?? []), o] } }); onChange(o.id); } : undefined} />
      );
    }
    case 'multi_select': {
      const cur = (v as string[]) ?? [];
      return (
        <OptPicker id={id} f={f} selected={cur} autoFocus={autoFocus} onDone={onDone}
          onPick={(x) => onChange([...cur, x])} onRemove={(x) => onChange(cur.filter((y) => y !== x))}
          onCreate={f.def ? async (labelTxt) => { const o = { id: newOptId(), label: labelTxt, color: PALETTE[(f.options?.length ?? 0) % PALETTE.length] }; await defs.mutateAsync({ id: f.def!.id, row: { options: [...(f.options ?? []), o] } }); onChange([...cur, o.id]); } : undefined} />
      );
    }
    case 'relation': {
      const cur = (v as string[]) ?? [];
      const single = !!f.builtin;
      const all = rel.options(f.relation_to!).filter((x) => !cur.includes(x.id));
      return (
        <div className="db-multi">
          {cur.map((x) => <span key={x} className="db-rel">{rel.title(f.relation_to!, x)}<button type="button" className="db-chip-x" aria-label={`Remove ${rel.title(f.relation_to!, x)}`} onClick={() => onChange(cur.filter((y) => y !== x))}><X size={11} /></button></span>)}
          <select id={id} ref={ref} className="select db-in db-add" value="" aria-label={`Link ${ENTITIES[f.relation_to as keyof typeof ENTITIES]?.label.toLowerCase() ?? 'page'}`}
            onChange={(e) => { const x = e.target.value; if (x) onChange(single ? [x] : [...cur, x]); }} onBlur={onDone}>
            <option value="">{single && cur.length ? 'Change…' : '+ Link…'}</option>
            {all.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
        </div>
      );
    }
    case 'text':
      if (f.builtin && ['description', 'notes', 'body'].includes(f.key))
        return <textarea id={id} ref={ref} className="textarea db-in" rows={3} value={draft} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Escape') onDone?.(); }} />;
      return <input id={id} ref={ref} className="input db-in" value={draft} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={keys} />;
    default:
      return <input id={id} ref={ref} className="input db-in" type={f.kind === 'number' ? 'number' : f.kind === 'url' ? 'url' : 'text'} inputMode={f.kind === 'number' ? 'decimal' : undefined}
        value={draft} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={keys} placeholder={f.kind === 'url' ? 'https://' : ''} />;
  }
}

function OptPicker({ id, f, selected, single, onPick, onRemove, onCreate, onDone, autoFocus }: {
  id: string; f: Field; selected: string[]; single?: boolean; autoFocus?: boolean;
  onPick: (id: string) => void; onRemove: (id: string) => void; onCreate?: (label: string) => Promise<void>; onDone?: () => void;
}) {
  const [txt, setTxt] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const opts: SelectOpt[] = f.options ?? [];
  const q = txt.trim().toLocaleLowerCase('en');
  const list = opts.filter((o) => (single || !selected.includes(o.id)) && (!q || o.label.toLocaleLowerCase('en').includes(q)));
  const exact = opts.some((o) => o.label.toLocaleLowerCase('en') === q);
  return (
    <div className="db-opts" ref={box} onBlur={(e) => { if (onDone && !box.current?.contains(e.relatedTarget as Node)) onDone(); }}>
      {!!selected.length && <div className="db-chips">{selected.map((s) => { const o = opts.find((x) => x.id === s); return <Chip key={s} o={o ?? { label: s }} onRemove={() => onRemove(s)} />; })}</div>}
      <input id={id} className="input db-in" autoFocus={autoFocus} value={txt} placeholder={onCreate ? 'Search or create…' : 'Search…'} aria-label={`${f.name} options`}
        onChange={(e) => setTxt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); if (list[0]) { onPick(list[0].id); setTxt(''); } else if (q && onCreate) { void onCreate(txt.trim()); setTxt(''); } }
          if (e.key === 'Escape') onDone?.();
        }} />
      <div className="db-optlist" role="listbox" aria-label={f.name}>
        {list.map((o) => (
          <button key={o.id} type="button" role="option" aria-selected={selected.includes(o.id)} className={`db-opt${selected.includes(o.id) ? ' on' : ''}`} onClick={() => { onPick(o.id); setTxt(''); }}>
            <Chip o={o} />{selected.includes(o.id) && <Check size={13} />}
          </button>
        ))}
        {q && !exact && onCreate && <button type="button" className="db-opt" onClick={() => { void onCreate(txt.trim()); setTxt(''); }}><Plus size={13} />Create “{txt.trim()}”</button>}
        {!list.length && !(q && onCreate) && <span className="small muted" style={{ padding: '4px 6px' }}>No options</span>}
      </div>
    </div>
  );
}
