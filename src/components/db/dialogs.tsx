// Alan ayarları (özellik ekle/düzenle) ve kayıt penceresi (tüm alanlar + bu kayda bağlananlar).
import { RecordMenu } from '../RecordMenu';
import type { RecordKind } from '../../lib/recordOps';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, ExternalLink, Maximize2, Plus, Save, Trash2 } from 'lucide-react';
import { ConfirmButton, Dialog, Field as FormField, useToast } from '../ui';
import { useEditors } from '../Editors';
import type { Task } from '../../lib/types';
import {
  ENTITIES, ENTITY_LIST, KIND_LABEL, PALETTE, newOptId, titleOf, useDefMutation, useDeleteRow, useEntityRows, useFields, usePropDefs, useSetValue,
  type EntityType, type Field, type PropDef, type PropKind, type RelTarget, type Row, type SelectOpt,
} from '../../lib/props';
import { Editor, KIND_ICON, useRelIndex } from './cells';

export function FieldSettings({ entity, def, onClose, onSaved }: { entity: EntityType; def?: PropDef; onClose: () => void; onSaved?: (d: PropDef) => void }) {
  const m = useDefMutation();
  const toast = useToast();
  const defs = usePropDefs(entity);
  const [name, setName] = useState(def?.name ?? '');
  const [kind, setKind] = useState<PropKind>(def?.kind ?? 'select');
  const [rel, setRel] = useState<RelTarget>(def?.relation_to ?? 'project');
  const [opts, setOpts] = useState<SelectOpt[]>(def?.options ?? []);
  const [newOpt, setNewOpt] = useState('');
  const hasOpts = kind === 'select' || kind === 'multi_select';
  const addOpt = () => { const l = newOpt.trim(); if (!l) return; setOpts((o) => [...o, { id: newOptId(), label: l, color: PALETTE[o.length % PALETTE.length] }]); setNewOpt(''); };
  const move = (i: number, d: number) => setOpts((o) => { const n = [...o]; const j = i + d; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });
  async function save() {
    if (!name.trim()) return toast.fail(new Error('Give the property a name'));
    try {
      const row: Partial<PropDef> = { name: name.trim(), kind, options: hasOpts ? opts : [], relation_to: kind === 'relation' ? rel : null };
      const d = def ? await m.mutateAsync({ id: def.id, row }) : await m.mutateAsync({ row: { ...row, entity_type: entity, position: (defs.data.at(-1)?.position ?? 0) + 1 } });
      if (d) onSaved?.(d);
      toast.ok(def ? 'Property saved' : 'Property added'); onClose();
    } catch (e) { toast.fail(e); }
  }
  return (
    <Dialog title={def ? `Edit “${def.name}”` : `New property · ${ENTITIES[entity].plural}`} onClose={onClose}>
      <div className="stack">
        <FormField label="Name"><input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Medium, Mood, Series" onKeyDown={(e) => e.key === 'Enter' && !hasOpts && save()} /></FormField>
        <FormField label="Type">
          <div className="db-kinds" role="radiogroup" aria-label="Property type">
            {(Object.keys(KIND_LABEL) as PropKind[]).map((k) => { const I = KIND_ICON[k]; return (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={`chip${kind === k ? ' on' : ''}`} disabled={!!def && def.kind !== k && !compatible(def.kind, k)} onClick={() => setKind(k)}><I size={13} />{KIND_LABEL[k]}</button>
            ); })}
          </div>
        </FormField>
        {kind === 'relation' && (
          <FormField label="Links to">
            <select id="pf-rel" className="select" value={rel} onChange={(e) => setRel(e.target.value as RelTarget)}>
              {ENTITY_LIST.map((x) => <option key={x.type} value={x.type}>{x.plural}</option>)}
              <option value="page">Pages</option>
            </select>
          </FormField>
        )}
        {hasOpts && (
          <FormField label="Options">
            <div className="db-optedit">
              {opts.map((o, i) => (
                <div key={o.id} className="db-optrow">
                  <input id={`pf-oc-${o.id}`} type="color" className="db-color" value={o.color} aria-label={`Color of ${o.label}`} onChange={(e) => setOpts((x) => x.map((y) => (y.id === o.id ? { ...y, color: e.target.value } : y)))} />
                  <input id={`pf-ol-${o.id}`} className="input" value={o.label} aria-label="Option name" onChange={(e) => setOpts((x) => x.map((y) => (y.id === o.id ? { ...y, label: e.target.value } : y)))} />
                  <button type="button" className="btn btn-ghost icon-btn" aria-label="Move up" title="Move up" onClick={() => move(i, -1)} disabled={!i}><ArrowUp size={14} /></button>
                  <button type="button" className="btn btn-ghost icon-btn" aria-label="Move down" title="Move down" onClick={() => move(i, 1)} disabled={i === opts.length - 1}><ArrowDown size={14} /></button>
                  <button type="button" className="btn btn-ghost icon-btn" aria-label={`Delete ${o.label}`} title="Delete option" onClick={() => setOpts((x) => x.filter((y) => y.id !== o.id))}><Trash2 size={14} /></button>
                </div>
              ))}
              <div className="db-optrow">
                <input id="pf-new-opt" className="input" value={newOpt} placeholder="New option…" onChange={(e) => setNewOpt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOpt(); } }} />
                <button type="button" className="btn btn-glass" onClick={addOpt}><Plus size={14} />Add</button>
              </div>
            </div>
          </FormField>
        )}
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {def ? <ConfirmButton className="btn btn-ghost" label={<><Trash2 size={14} />Delete property</>} confirmText={`Delete “${def.name}”? Values stay in the records and come back if you restore it from the trash.`}
            onConfirm={async () => { try { await m.mutateAsync({ id: def.id, del: true }); toast.ok('Property moved to trash'); onClose(); } catch (e) { toast.fail(e); } }} /> : <span />}
          <button type="button" className="btn btn-primary" onClick={save} disabled={m.isPending}><Save size={15} />Save</button>
        </div>
      </div>
    </Dialog>
  );
}
const compatible = (a: PropKind, b: PropKind) => (a === 'select' && b === 'multi_select') || (a === 'text' && b === 'url') || (a === 'url' && b === 'text');

/** Kayıt penceresi: Notion'daki “sayfa önizleme” gibi tüm alanlar düzenlenebilir. */
export function RecordPeek({ entity, id, onClose }: { entity: EntityType; id: string; onClose: () => void }) {
  const cfg = ENTITIES[entity];
  const rows = useEntityRows(entity);
  const row = rows.data?.find((r) => r.id === id);
  const fields = useFields(entity);
  const setValue = useSetValue(entity);
  const del = useDeleteRow(entity);
  const toast = useToast();
  const { openTask } = useEditors();
  const [newProp, setNewProp] = useState(false);
  const allDefs = usePropDefs();
  // Bu kayda bağlananlar: diğer listelerdeki ilişki alanları (yerleşik + özel)
  const incoming = useMemo(() => {
    const out: { from: EntityType; f: Field }[] = [];
    for (const e of ENTITY_LIST) for (const f of e.fields) if (f.kind === 'relation' && f.relation_to === entity) out.push({ from: e.type, f });
    for (const d of allDefs.data) if (d.kind === 'relation' && d.relation_to === entity) out.push({ from: d.entity_type, f: { key: `p:${d.id}`, name: d.name, kind: 'relation', def: d, get: (r) => r.props?.[d.id] ?? [] } });
    return out;
  }, [allDefs.data, entity]);
  const sources = new Set(incoming.map((x) => x.from));
  const rel = useRelIndex([...fields.map((f) => f.relation_to), ...sources]);
  const srcRows = {
    task: useEntityRows(sources.has('task') ? 'task' : null).data, artwork: useEntityRows(sources.has('artwork') ? 'artwork' : null).data,
    opportunity: useEntityRows(sources.has('opportunity') ? 'opportunity' : null).data, contact: useEntityRows(sources.has('contact') ? 'contact' : null).data,
    project: useEntityRows(sources.has('project') ? 'project' : null).data, idea: useEntityRows(sources.has('idea') ? 'idea' : null).data,
  } as Record<EntityType, Row[] | undefined>;
  const [peek, setPeek] = useState<{ e: EntityType; id: string } | null>(null);
  if (!row) return <Dialog title={cfg.label} onClose={onClose}><p className="muted">{rows.isLoading ? 'Loading…' : 'This record was not found (it may be in the trash).'}</p></Dialog>;
  const title = fields[0];
  const set = (f: Field, v: unknown) => setValue(row, f, v).catch(toast.fail);
  const back = incoming.map(({ from, f }) => ({ from, f, list: (srcRows[from] ?? []).filter((r) => (f.get(r) as string[]).includes(id)) })).filter((x) => x.list.length);
  const href = cfg.href?.(row);

  return (
    <Dialog title={`${cfg.label}: ${titleOf(entity, row)}`} onClose={onClose} wide>
      <div className="db-peek">
        <input id="peek-title" className="input db-peek-title" defaultValue={String(title.get(row) ?? '')} aria-label={title.name} key={`${row.id}-${String(title.get(row))}`}
          onBlur={(e) => { if (e.target.value !== title.get(row)) void set(title, e.target.value); }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        <div className="db-props">
          {fields.slice(1).map((f) => { const I = KIND_ICON[f.kind]; return (
            <div key={f.key} className="db-prop">
              <label htmlFor={`peek-${f.key}`} className="db-prop-l"><I size={13} />{f.name}</label>
              <div className="db-prop-v"><Editor id={`peek-${f.key}`} f={f} v={f.get(row)} rel={rel} onChange={(v) => set(f, v)} /></div>
            </div>
          ); })}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNewProp(true)}><Plus size={14} />Add a property</button>
        </div>
        {!!back.length && (
          <section className="db-back">
            <h3 className="small">Linked here</h3>
            {back.map(({ from, f, list }) => (
              <div key={`${from}-${f.key}`} className="db-back-g">
                <span className="small muted">{ENTITIES[from].plural} · {f.name}</span>
                <div className="db-chips">{list.map((r) => <button key={r.id} type="button" className="db-rel btn-link" onClick={() => setPeek({ e: from, id: r.id })}><ArrowUpRight size={11} />{titleOf(from, r)}</button>)}</div>
              </div>
            ))}
          </section>
        )}
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <ConfirmButton className="btn btn-ghost" label={<><Trash2 size={14} />Delete</>} confirmText={`Move “${titleOf(entity, row)}” to trash?`} onConfirm={async () => { try { await del(row.id); toast.ok('Moved to trash'); onClose(); } catch (e) { toast.fail(e); } }} />
          <div className="row">
            <RecordMenu kind={entity as RecordKind} id={row.id} title={titleOf(entity, row)} href={href} after={(e) => { if (e.type === 'duplicated') onClose(); }} />
            {entity === 'task' && <button type="button" className="btn btn-glass" onClick={() => { onClose(); openTask(row as unknown as Task); }}><Maximize2 size={14} />Task editor</button>}
            {href && <Link className="btn btn-glass" to={href} onClick={onClose}><ExternalLink size={14} />Open full page</Link>}
          </div>
        </div>
      </div>
      {newProp && <FieldSettings entity={entity} onClose={() => setNewProp(false)} />}
      {peek && <RecordPeek entity={peek.e} id={peek.id} onClose={() => setPeek(null)} />}
    </Dialog>
  );
}
