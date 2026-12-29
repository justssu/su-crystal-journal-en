// Notion tarzı veritabanı görünümü: kayıtlı görünümler (sekmeler), filtre/sıralama/gruplama, alan göster-gizle,
// tablo · pano · takvim · galeri · liste düzenleri. Her liste (görev, eser, fırsat, kişi, proje, fikir) aynı bileşeni kullanır.
import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDownUp, ChevronLeft, ChevronRight, Columns3, Copy, Eye, EyeOff, Filter as FilterIcon, GalleryHorizontalEnd, Group, LayoutGrid,
  List as ListIcon, Maximize2, Pencil, Plus, Search, Settings2, Table2, Trash2, X, CalendarDays, ArrowUp, ArrowDown,
} from 'lucide-react';
import { ConfirmButton, useToast } from '../ui';
import { ArtImage } from '../ArtImage';
import type { Artwork } from '../../lib/artworks';
import { addDays, todayKey } from '../../lib/dates';
import {
  ENTITIES, LAYOUT_LABEL, OPS, OP_LABEL, applyView, groupRows, isEmpty, opNeedsValue, titleOf,
  useCreateRow, useEntityRows, useFields, useSavedViews, useSetValue, useViewMutation,
  type EntityType, type Field, type Filter, type Layout, type Row, type SavedView, type ViewConfig,
} from '../../lib/props';
import { Editor, KIND_ICON, Value, fmtDate, useRelIndex, type RelIndex } from './cells';
import { FieldSettings, RecordPeek } from './dialogs';

const LAYOUT_ICON: Record<Layout, typeof Table2> = { table: Table2, board: Columns3, calendar: CalendarDays, gallery: LayoutGrid, list: ListIcon };
const DEFAULT_HIDDEN = ['description', 'notes', 'body', 'created_at', 'last_contact_at', 'phone', 'email', 'dimensions'];
const DEFAULT_LAYOUT: Record<EntityType, Layout> = { task: 'table', artwork: 'gallery', opportunity: 'board', contact: 'table', project: 'board', idea: 'board' };
type Panel = null | 'filter' | 'sort' | 'group' | 'props' | 'view';

export function DatabaseView({ entity, viewId, onViewChange, embedded, title }: {
  entity: EntityType; viewId?: string | null; onViewChange?: (id: string) => void; embedded?: boolean; title?: ReactNode;
}) {
  const cfgE = ENTITIES[entity];
  const rows = useEntityRows(entity);
  const fields = useFields(entity);
  const views = useSavedViews(entity);
  const vm = useViewMutation();
  const toast = useToast();
  const setValue = useSetValue(entity);
  const create = useCreateRow(entity);
  const [localId, setLocalId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [search, setSearch] = useState('');
  const [peek, setPeek] = useState<{ e: EntityType; id: string } | null>(null);
  const [fieldDlg, setFieldDlg] = useState<{ def?: Field['def'] } | null>(null);

  const virtual: SavedView = { id: '_default', entity_type: entity, name: 'All', icon: null, layout: DEFAULT_LAYOUT[entity], config: {}, position: 0 };
  const list = views.data.length ? views.data : [virtual];
  const activeId = viewId ?? localId;
  const view = list.find((v) => v.id === activeId) ?? list[0];
  const cfg = view.config ?? {};
  const pick = (id: string) => { setLocalId(id); onViewChange?.(id); };

  /** Görünüm ayarını yazar; sanal "All" görünümünü ilk değişiklikte kalıcı yapar. */
  async function update(patch: Partial<ViewConfig>, extra: Partial<SavedView> = {}) {
    try {
      if (view.id === '_default') {
        const v = await vm.mutateAsync({ row: { entity_type: entity, name: view.name, layout: extra.layout ?? view.layout, config: { ...cfg, ...patch }, position: 1, ...extra } });
        if (v) pick(v.id);
      } else await vm.mutateAsync({ id: view.id, row: { config: { ...cfg, ...patch }, ...extra } });
    } catch (e) { toast.fail(e); }
  }
  async function addView(layout: Layout) {
    try {
      const v = await vm.mutateAsync({ row: { entity_type: entity, name: LAYOUT_LABEL[layout], layout, config: {}, position: (views.data.at(-1)?.position ?? 0) + 1 } });
      if (view.id === '_default' && !views.data.length) await vm.mutateAsync({ row: { entity_type: entity, name: 'All', layout: virtual.layout, config: {}, position: 0 } });
      if (v) { pick(v.id); setPanel('view'); }
    } catch (e) { toast.fail(e); }
  }

  const byKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);
  const ordered = useMemo(() => {
    const order = cfg.visible ?? [];
    const rest = fields.filter((f) => !order.includes(f.key));
    return [...order.map((k) => byKey.get(k)).filter(Boolean) as Field[], ...rest];
  }, [fields, byKey, cfg.visible]);
  const hidden = new Set(cfg.hidden ?? DEFAULT_HIDDEN);
  const titleKey = cfgE.titleKey;
  const shown = ordered.filter((f) => f.key !== titleKey && !hidden.has(f.key));
  const rel = useRelIndex(fields.map((f) => f.relation_to));
  const data = useMemo(() => applyView(rows.data ?? [], fields, { ...cfg, search }, (r) => titleOf(entity, r)), [rows.data, fields, cfg, search, entity]);
  const groupField = cfg.group_by ? byKey.get(cfg.group_by) : undefined;
  const boardField = view.layout === 'board' ? (groupField ?? fields.find((f) => f.kind === 'select')) : undefined;
  const dateField = (cfg.date_by ? byKey.get(cfg.date_by) : undefined) ?? fields.find((f) => f.kind === 'date' && !f.readonly) ?? fields.find((f) => f.kind === 'date');
  const set = (r: Row, f: Field, v: unknown) => setValue(r, f, v).catch(toast.fail);
  /** Filtre/grup değerleri yeni kayda varsayılan olur (Notion gibi). */
  const defaultsFor = (extra: { f: Field; v: unknown }[] = []) => {
    const out = [...extra];
    for (const x of cfg.filters ?? []) {
      const f = byKey.get(x.field);
      if (!f || f.readonly || out.some((o) => o.f.key === f.key)) continue;
      if (x.op === 'is' && !isEmpty(x.value)) out.push({ f, v: x.value });
      if (x.op === 'contains' && (f.kind === 'multi_select' || f.kind === 'relation') && !isEmpty(x.value)) out.push({ f, v: [x.value] });
      if (x.op === 'checked') out.push({ f, v: true });
    }
    return out;
  };
  async function add(title = '', extra: { f: Field; v: unknown }[] = [], open = true) {
    try { const r = await create(title, defaultsFor(extra)); if (open) setPeek({ e: entity, id: r.id }); return r; } catch (e) { toast.fail(e); }
  }
  const openRow = (r: Row) => setPeek({ e: entity, id: r.id });
  const groups = view.layout === 'table' || view.layout === 'list' || view.layout === 'gallery'
    ? groupRows(data, groupField, (id) => (groupField?.relation_to ? rel.title(groupField.relation_to, id) : id)).filter((g) => !cfg.hide_empty_groups || g.rows.length) : [];
  const nFilters = (cfg.filters ?? []).length, nSorts = (cfg.sorts ?? []).length;
  const tog = (p: Panel) => setPanel((x) => (x === p ? null : p));
  const ctx: Ctx = { entity, fields, shown, rel, set, openRow, add, titleKey };

  return (
    <section className={`glass panel db${embedded ? ' db-embedded' : ''}`}>
      {title && <div className="panel-head">{title}</div>}
      <div className="db-tabs" role="tablist" aria-label={`${cfgE.plural} views`}>
        {list.map((v) => { const I = LAYOUT_ICON[v.layout]; return (
          <button key={v.id} type="button" role="tab" aria-selected={v.id === view.id} className={`db-tab${v.id === view.id ? ' on' : ''}`}
            onClick={() => (v.id === view.id ? tog('view') : pick(v.id))} title={v.id === view.id ? 'View settings' : v.name}>
            <I size={14} />{v.icon ? `${v.icon} ` : ''}{v.name}
          </button>
        ); })}
        <details className="db-addview">
          <summary className="db-tab" aria-label="Add a view" title="Add a view"><Plus size={14} />View</summary>
          <div className="db-addview-m">{(Object.keys(LAYOUT_LABEL) as Layout[]).map((l) => { const I = LAYOUT_ICON[l]; return <button key={l} type="button" className="chip" onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; void addView(l); }}><I size={13} />{LAYOUT_LABEL[l]}</button>; })}</div>
        </details>
      </div>

      <div className="db-bar">
        <label className="db-search"><Search size={14} /><input id={`dbq-${entity}-${view.id}`} className="input" aria-label={`Search ${cfgE.plural.toLowerCase()}…`} placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <button type="button" className={`btn btn-sm ${nFilters ? 'btn-primary' : 'btn-glass'}`} aria-expanded={panel === 'filter'} onClick={() => tog('filter')}><FilterIcon size={14} />Filter{nFilters ? ` ${nFilters}` : ''}</button>
        <button type="button" className={`btn btn-sm ${nSorts ? 'btn-primary' : 'btn-glass'}`} aria-expanded={panel === 'sort'} onClick={() => tog('sort')}><ArrowDownUp size={14} />Sort{nSorts ? ` ${nSorts}` : ''}</button>
        {view.layout !== 'calendar' && <button type="button" className={`btn btn-sm ${cfg.group_by ? 'btn-primary' : 'btn-glass'}`} aria-expanded={panel === 'group'} onClick={() => tog('group')}><Group size={14} />{view.layout === 'board' ? 'Columns' : 'Group'}</button>}
        <button type="button" className="btn btn-sm btn-glass" aria-expanded={panel === 'props'} onClick={() => tog('props')}><Eye size={14} />Properties</button>
        <button type="button" className="btn btn-sm btn-glass" aria-expanded={panel === 'view'} onClick={() => tog('view')}><Settings2 size={14} />View</button>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => add()}><Plus size={14} />New</button>
      </div>

      {panel === 'filter' && <FilterPanel fields={fields} cfg={cfg} rel={rel} update={update} />}
      {panel === 'sort' && <SortPanel fields={fields} cfg={cfg} update={update} />}
      {panel === 'group' && (
        <div className="db-panel">
          <label className="db-row-l" htmlFor="db-group">{view.layout === 'board' ? 'Columns by' : 'Group by'}</label>
          <select id="db-group" className="select" value={cfg.group_by ?? (view.layout === 'board' ? boardField?.key ?? '' : '')} onChange={(e) => update({ group_by: e.target.value || null })}>
            {view.layout !== 'board' && <option value="">No grouping</option>}
            {fields.filter((f) => ['select', 'multi_select', 'checkbox', 'relation', ...(view.layout === 'board' ? [] : ['date'])].includes(f.kind)).map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
          </select>
          <label className="row small" style={{ gap: 6 }}><input id="db-hide-empty" type="checkbox" checked={!!cfg.hide_empty_groups} onChange={(e) => update({ hide_empty_groups: e.target.checked })} />Hide empty groups</label>
        </div>
      )}
      {panel === 'props' && (
        <PropsPanel ordered={ordered} hidden={hidden} titleKey={titleKey}
          onToggle={(k) => { const h = new Set(hidden); if (h.has(k)) h.delete(k); else h.add(k); void update({ hidden: [...h] }); }}
          onMove={(k, d) => { const keys = ordered.map((f) => f.key); const i = keys.indexOf(k), j = i + d; if (j < 0 || j >= keys.length) return; [keys[i], keys[j]] = [keys[j], keys[i]]; void update({ visible: keys }); }}
          onEdit={(f) => setFieldDlg({ def: f.def })} onAdd={() => setFieldDlg({})} />
      )}
      {panel === 'view' && (
        <ViewPanel view={view} fields={fields} dateKey={dateField?.key} canDelete={views.data.length > 1 && view.id !== '_default'}
          onRename={(name) => (view.id === '_default' ? update({}, { name }) : vm.mutate({ id: view.id, row: { name } }))}
          onLayout={(layout) => (view.id === '_default' ? update({}, { layout }) : vm.mutate({ id: view.id, row: { layout } }))}
          onDate={(k) => update({ date_by: k })}
          onDuplicate={async () => { const v = await vm.mutateAsync({ row: { entity_type: entity, name: `${view.name} copy`, layout: view.layout, config: cfg, position: (views.data.at(-1)?.position ?? 0) + 1 } }).catch(toast.fail); if (v) pick(v.id); }}
          onDelete={() => { vm.mutate({ id: view.id, del: true }); pick(list.find((v) => v.id !== view.id)!.id); setPanel(null); }} />
      )}

      {rows.isLoading && <p className="muted small">Loading…</p>}
      {view.layout === 'table' && <TableLayout ctx={ctx} groups={groups} cfg={cfg} onSort={(k) => {
        const cur = (cfg.sorts ?? []).find((s) => s.field === k);
        void update({ sorts: !cur ? [{ field: k, dir: 'asc' }] : cur.dir === 'asc' ? [{ field: k, dir: 'desc' }] : [] });
      }} onField={(f) => setFieldDlg({ def: f?.def })} groupField={groupField} />}
      {view.layout === 'list' && <ListLayout ctx={ctx} groups={groups} groupField={groupField} />}
      {view.layout === 'gallery' && <GalleryLayout ctx={ctx} groups={groups} groupField={groupField} />}
      {view.layout === 'board' && (boardField ? <BoardLayout ctx={ctx} data={data} f={boardField} hideEmpty={!!cfg.hide_empty_groups} />
        : <p className="muted small">Add a Select property to use the board. <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFieldDlg({})}><Plus size={13} />Add property</button></p>)}
      {view.layout === 'calendar' && (dateField ? <CalendarLayout ctx={ctx} data={data} f={dateField} /> : <p className="muted small">Add a Date property to use the calendar.</p>)}
      {!rows.isLoading && !data.length && view.layout !== 'calendar' && view.layout !== 'board' && <p className="muted small db-empty">{nFilters || search ? 'Nothing matches these filters.' : `No ${cfgE.plural.toLowerCase()} yet.`}</p>}

      {peek && <RecordPeek entity={peek.e} id={peek.id} onClose={() => setPeek(null)} />}
      {fieldDlg && <FieldSettings entity={entity} def={fieldDlg.def} onClose={() => setFieldDlg(null)}
        onSaved={(d) => { if (!fieldDlg.def && hidden.has(`p:${d.id}`)) void update({ hidden: [...hidden].filter((k) => k !== `p:${d.id}`) }); }} />}
    </section>
  );
}

interface Ctx {
  entity: EntityType; fields: Field[]; shown: Field[]; rel: RelIndex; titleKey: string;
  set: (r: Row, f: Field, v: unknown) => void; openRow: (r: Row) => void;
  add: (title?: string, extra?: { f: Field; v: unknown }[], open?: boolean) => Promise<Row | undefined>;
}

// ── Paneller ──────────────────────────────────────────
function FilterPanel({ fields, cfg, rel, update }: { fields: Field[]; cfg: ViewConfig; rel: RelIndex; update: (p: Partial<ViewConfig>) => void }) {
  const flts = cfg.filters ?? [];
  const put = (i: number, p: Partial<Filter>) => update({ filters: flts.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  return (
    <div className="db-panel">
      {flts.length > 1 && (
        <label className="row small" style={{ gap: 6 }} htmlFor="db-match">Match
          <select id="db-match" className="select db-in" value={cfg.match ?? 'all'} onChange={(e) => update({ match: e.target.value as 'all' | 'any' })}><option value="all">all filters</option><option value="any">any filter</option></select>
        </label>
      )}
      {flts.map((x, i) => {
        const f = fields.find((y) => y.key === x.field) ?? fields[0];
        return (
          <div key={i} className="db-frow">
            <select id={`dbf-f-${i}`} className="select db-in" aria-label="Property" value={f.key} onChange={(e) => { const nf = fields.find((y) => y.key === e.target.value)!; put(i, { field: nf.key, op: OPS[nf.kind][0], value: undefined }); }}>
              {fields.map((y) => <option key={y.key} value={y.key}>{y.name}</option>)}
            </select>
            <select id={`dbf-o-${i}`} className="select db-in" aria-label="Condition" value={x.op} onChange={(e) => put(i, { op: e.target.value as Filter['op'] })}>
              {OPS[f.kind].map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}
            </select>
            {opNeedsValue(x.op) && <FilterValue id={`dbf-v-${i}`} f={f} v={x.value} rel={rel} onChange={(v) => put(i, { value: v })} />}
            <button type="button" className="btn btn-ghost icon-btn" aria-label="Remove filter" title="Remove filter" onClick={() => update({ filters: flts.filter((_, j) => j !== i) })}><X size={14} /></button>
          </div>
        );
      })}
      <div className="row">
        <button type="button" className="btn btn-glass btn-sm" onClick={() => update({ filters: [...flts, { field: fields[1]?.key ?? fields[0].key, op: OPS[(fields[1] ?? fields[0]).kind][0] }] })}><Plus size={13} />Add filter</button>
        {!!flts.length && <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ filters: [] })}><Trash2 size={13} />Clear</button>}
      </div>
    </div>
  );
}
function FilterValue({ id, f, v, rel, onChange }: { id: string; f: Field; v: unknown; rel: RelIndex; onChange: (v: unknown) => void }) {
  if (f.kind === 'select' || f.kind === 'multi_select')
    return <select id={id} className="select db-in" aria-label="Value" value={String(v ?? '')} onChange={(e) => onChange(e.target.value)}><option value="">Choose…</option>{f.options?.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>;
  if (f.kind === 'relation')
    return <select id={id} className="select db-in" aria-label="Value" value={String(v ?? '')} onChange={(e) => onChange(e.target.value)}><option value="">Choose…</option>{rel.options(f.relation_to!).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select>;
  return <input id={id} className="input db-in" aria-label="Value" type={f.kind === 'date' ? 'date' : f.kind === 'number' ? 'number' : 'text'} value={String(v ?? '')} onChange={(e) => onChange(e.target.value)} />;
}
function SortPanel({ fields, cfg, update }: { fields: Field[]; cfg: ViewConfig; update: (p: Partial<ViewConfig>) => void }) {
  const s = cfg.sorts ?? [];
  return (
    <div className="db-panel">
      {s.map((x, i) => (
        <div key={i} className="db-frow">
          <select id={`dbs-f-${i}`} className="select db-in" aria-label="Sort by" value={x.field} onChange={(e) => update({ sorts: s.map((y, j) => (j === i ? { ...y, field: e.target.value } : y)) })}>
            {fields.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
          </select>
          <select id={`dbs-d-${i}`} className="select db-in" aria-label="Direction" value={x.dir} onChange={(e) => update({ sorts: s.map((y, j) => (j === i ? { ...y, dir: e.target.value as 'asc' | 'desc' } : y)) })}>
            <option value="asc">Ascending</option><option value="desc">Descending</option>
          </select>
          <button type="button" className="btn btn-ghost icon-btn" aria-label="Remove sort" title="Remove sort" onClick={() => update({ sorts: s.filter((_, j) => j !== i) })}><X size={14} /></button>
        </div>
      ))}
      <div className="row">
        <button type="button" className="btn btn-glass btn-sm" onClick={() => update({ sorts: [...s, { field: fields.find((f) => !s.some((y) => y.field === f.key))?.key ?? fields[0].key, dir: 'asc' }] })}><Plus size={13} />Add sort</button>
        {!s.length && <span className="small muted">Without a sort, your manual order is used.</span>}
      </div>
    </div>
  );
}
function PropsPanel({ ordered, hidden, titleKey, onToggle, onMove, onEdit, onAdd }: {
  ordered: Field[]; hidden: Set<string>; titleKey: string; onToggle: (k: string) => void; onMove: (k: string, d: number) => void; onEdit: (f: Field) => void; onAdd: () => void;
}) {
  return (
    <div className="db-panel db-propsp">
      {ordered.filter((f) => f.key !== titleKey).map((f) => { const I = KIND_ICON[f.kind]; const on = !hidden.has(f.key); return (
        <div key={f.key} className={`db-pp${on ? '' : ' off'}`}>
          <I size={13} /><span className="db-pp-n">{f.name}</span>{!f.builtin && <span className="small muted">custom</span>}
          <button type="button" className="btn btn-ghost icon-btn" aria-label={`Move ${f.name} up`} title="Move up" onClick={() => onMove(f.key, -1)}><ArrowUp size={13} /></button>
          <button type="button" className="btn btn-ghost icon-btn" aria-label={`Move ${f.name} down`} title="Move down" onClick={() => onMove(f.key, 1)}><ArrowDown size={13} /></button>
          {!f.builtin && <button type="button" className="btn btn-ghost icon-btn" aria-label={`Edit ${f.name}`} title="Edit property" onClick={() => onEdit(f)}><Pencil size={13} /></button>}
          <button type="button" className="btn btn-ghost icon-btn" aria-pressed={on} aria-label={on ? `Hide ${f.name}` : `Show ${f.name}`} title={on ? 'Hide' : 'Show'} onClick={() => onToggle(f.key)}>{on ? <Eye size={13} /> : <EyeOff size={13} />}</button>
        </div>
      ); })}
      <button type="button" className="btn btn-glass btn-sm" onClick={onAdd}><Plus size={13} />New property</button>
    </div>
  );
}
function ViewPanel({ view, fields, dateKey, canDelete, onRename, onLayout, onDate, onDuplicate, onDelete }: {
  view: SavedView; fields: Field[]; dateKey?: string; canDelete: boolean;
  onRename: (n: string) => void; onLayout: (l: Layout) => void; onDate: (k: string) => void; onDuplicate: () => void; onDelete: () => void;
}) {
  return (
    <div className="db-panel">
      <div className="db-frow">
        <label className="db-row-l" htmlFor="db-vname">Name</label>
        <input id="db-vname" className="input db-in" defaultValue={view.name} key={view.id + view.name} onBlur={(e) => { const n = e.target.value.trim(); if (n && n !== view.name) onRename(n); }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
      </div>
      <div className="db-frow" role="radiogroup" aria-label="Layout">
        <span className="db-row-l">Layout</span>
        {(Object.keys(LAYOUT_LABEL) as Layout[]).map((l) => { const I = LAYOUT_ICON[l]; return <button key={l} type="button" role="radio" aria-checked={view.layout === l} className={`chip${view.layout === l ? ' on' : ''}`} onClick={() => onLayout(l)}><I size={13} />{LAYOUT_LABEL[l]}</button>; })}
      </div>
      {view.layout === 'calendar' && (
        <div className="db-frow">
          <label className="db-row-l" htmlFor="db-vdate">Show by</label>
          <select id="db-vdate" className="select db-in" value={dateKey ?? ''} onChange={(e) => onDate(e.target.value)}>{fields.filter((f) => f.kind === 'date').map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}</select>
        </div>
      )}
      <div className="row">
        <button type="button" className="btn btn-glass btn-sm" onClick={onDuplicate}><Copy size={13} />Duplicate view</button>
        {canDelete && <ConfirmButton className="btn btn-ghost btn-sm" label={<><Trash2 size={13} />Delete view</>} confirmText={`Delete the “${view.name}” view? Records are not affected.`} onConfirm={onDelete} />}
      </div>
    </div>
  );
}

// ── Düzenler ──────────────────────────────────────────
function GroupHead({ g, f, n }: { g: { label: string; color?: string }; f?: Field; n: number }) {
  if (!f) return null;
  return <div className="db-ghead"><span className="db-gdot" style={{ background: g.color ?? 'var(--line, #ccc)' }} />{g.label}<span className="count">{n}</span></div>;
}

function TableLayout({ ctx, groups, cfg, onSort, onField, groupField }: { ctx: Ctx; groups: ReturnType<typeof groupRows>; cfg: ViewConfig; onSort: (k: string) => void; onField: (f?: Field) => void; groupField?: Field }) {
  const [edit, setEdit] = useState<string | null>(null);
  const titleF = ctx.fields.find((f) => f.key === ctx.titleKey)!;
  const cols = [titleF, ...ctx.shown];
  const sortOf = (k: string) => (cfg.sorts ?? []).find((s) => s.field === k)?.dir;
  return (
    <div className="db-tablewrap">
      <table className="db-table">
        <thead>
          <tr>
            {cols.map((f) => { const I = KIND_ICON[f.kind]; const s = sortOf(f.key); return (
              <th key={f.key} scope="col" className={f.key === ctx.titleKey ? 'db-th-title' : ''}>
                <span className="db-th">
                  <button type="button" className="db-th-b" onClick={() => onSort(f.key)} title="Sort by this property"><I size={13} />{f.name}{s === 'asc' ? <ArrowUp size={12} /> : s === 'desc' ? <ArrowDown size={12} /> : null}</button>
                  {!f.builtin && <button type="button" className="db-th-e" aria-label={`Edit ${f.name}`} title="Edit property" onClick={() => onField(f)}><Pencil size={11} /></button>}
                </span>
              </th>
            ); })}
            <th scope="col" className="db-th-add"><button type="button" className="db-th-b" aria-label="Add a property" title="Add a property" onClick={() => onField()}><Plus size={14} /></button></th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.id}>
            {groupField && <tr className="db-grow"><td colSpan={cols.length + 1}><GroupHead g={g} f={groupField} n={g.rows.length} /></td></tr>}
            {g.rows.map((r) => (
              <tr key={r.id}>
                {cols.map((f) => {
                  const k = `${r.id}:${f.key}`, editing = edit === k;
                  if (f.key === ctx.titleKey) return (
                    <td key={f.key} className="db-td-title">
                      {editing ? <Editor id={`c-${k}`} f={f} v={f.get(r)} rel={ctx.rel} autoFocus onChange={(v) => ctx.set(r, f, v)} onDone={() => setEdit(null)} />
                        : <span className="db-titlecell"><button type="button" className="db-title-b" onClick={() => ctx.openRow(r)}>{titleOf(ctx.entity, r)}</button>
                          <button type="button" className="db-mini" aria-label="Rename" title="Rename" onClick={() => setEdit(k)}><Pencil size={12} /></button>
                          <button type="button" className="db-mini" aria-label="Open" title="Open" onClick={() => ctx.openRow(r)}><Maximize2 size={12} /></button></span>}
                    </td>
                  );
                  if (f.kind === 'checkbox' && !f.readonly) return <td key={f.key}><input id={`c-${k}`} type="checkbox" className="db-cb" checked={f.get(r) === true} aria-label={f.name} onChange={(e) => ctx.set(r, f, e.target.checked)} /></td>;
                  return (
                    <td key={f.key} className={editing ? 'db-td-edit' : ''} onClick={() => !editing && !f.readonly && setEdit(k)}>
                      {editing ? <Editor id={`c-${k}`} f={f} v={f.get(r)} rel={ctx.rel} autoFocus onChange={(v) => { ctx.set(r, f, v); if (f.kind === 'select' || f.kind === 'date') setEdit(null); }} onDone={() => setEdit(null)} />
                        : <button type="button" className="db-cellbtn" disabled={f.readonly} aria-label={`${f.name}: edit`}><Value f={f} v={f.get(r)} rel={ctx.rel} /></button>}
                    </td>
                  );
                })}
                <td />
              </tr>
            ))}
            <tr className="db-newrow"><td colSpan={cols.length + 1}><QuickAdd ctx={ctx} extra={groupField && g.id !== '_none' && g.id !== '_all' ? [{ f: groupField, v: groupVal(groupField, g.id) }] : []} /></td></tr>
          </tbody>
        ))}
      </table>
    </div>
  );
}
const groupVal = (f: Field, id: string): unknown => (f.kind === 'checkbox' ? id === 'true' : f.kind === 'multi_select' || f.kind === 'relation' ? [id] : f.kind === 'date' ? `${id}-01` : id);

function QuickAdd({ ctx, extra }: { ctx: Ctx; extra: { f: Field; v: unknown }[] }) {
  const [t, setT] = useState('');
  const id = `qa-${ctx.entity}-${extra.map((x) => String(x.v)).join('-') || 'all'}`;
  return (
    <form className="db-qadd" onSubmit={async (e) => { e.preventDefault(); if (!t.trim()) return void ctx.add('', extra); await ctx.add(t.trim(), extra, false); setT(''); }}>
      <Plus size={14} /><input id={id} className="input db-in" value={t} onChange={(e) => setT(e.target.value)} placeholder={`New ${ENTITIES[ctx.entity].label.toLowerCase()}… (Enter)`} aria-label={`New ${ENTITIES[ctx.entity].label.toLowerCase()}`} />
    </form>
  );
}

function Props({ ctx, r, max = 6 }: { ctx: Ctx; r: Row; max?: number }) {
  const vals = ctx.shown.filter((f) => !isEmpty(f.get(r)) && !(f.kind === 'checkbox' && !f.get(r))).slice(0, max);
  if (!vals.length) return null;
  return <div className="db-cardprops">{vals.map((f) => <span key={f.key} className="db-cp" title={f.name}><Value f={f} v={f.get(r)} rel={ctx.rel} compact /></span>)}</div>;
}

function ListLayout({ ctx, groups, groupField }: { ctx: Ctx; groups: ReturnType<typeof groupRows>; groupField?: Field }) {
  return (
    <div className="db-list">
      {groups.map((g) => (
        <div key={g.id}>
          <GroupHead g={g} f={groupField} n={g.rows.length} />
          {g.rows.map((r) => (
            <button key={r.id} type="button" className="db-li" onClick={() => ctx.openRow(r)}>
              <span className="db-li-t">{titleOf(ctx.entity, r)}</span><Props ctx={ctx} r={r} />
            </button>
          ))}
          <QuickAdd ctx={ctx} extra={groupField && g.id !== '_none' && g.id !== '_all' ? [{ f: groupField, v: groupVal(groupField, g.id) }] : []} />
        </div>
      ))}
    </div>
  );
}

function GalleryLayout({ ctx, groups, groupField }: { ctx: Ctx; groups: ReturnType<typeof groupRows>; groupField?: Field }) {
  const Icon = ENTITIES[ctx.entity].Icon;
  return (
    <>
      {groups.map((g) => (
        <div key={g.id}>
          <GroupHead g={g} f={groupField} n={g.rows.length} />
          <div className="db-gallery">
            {g.rows.map((r) => (
              <button key={r.id} type="button" className="db-gcard" onClick={() => ctx.openRow(r)}>
                <span className="db-gcover">{ctx.entity === 'artwork' ? <ArtImage a={r as unknown as Artwork} /> : <Icon size={28} strokeWidth={1.4} />}</span>
                <span className="db-gbody"><b>{titleOf(ctx.entity, r)}</b><Props ctx={ctx} r={r} max={4} /></span>
              </button>
            ))}
            <button type="button" className="db-gcard db-gnew" onClick={() => ctx.add('', groupField && g.id !== '_none' && g.id !== '_all' ? [{ f: groupField, v: groupVal(groupField, g.id) }] : [])}><Plus size={20} />New</button>
          </div>
        </div>
      ))}
    </>
  );
}

function BoardLayout({ ctx, data, f, hideEmpty }: { ctx: Ctx; data: Row[]; f: Field; hideEmpty: boolean }) {
  const groups = groupRows(data, f, (id) => (f.relation_to ? ctx.rel.title(f.relation_to, id) : id)).filter((g) => !hideEmpty || g.rows.length);
  const [over, setOver] = useState<string | null>(null);
  const drop = (gid: string, e: React.DragEvent) => {
    e.preventDefault(); setOver(null);
    const [rid, from] = e.dataTransfer.getData('text/plain').split('|');
    const r = data.find((x) => x.id === rid);
    if (!r || from === gid || f.readonly) return;
    const to = gid === '_none' ? null : gid;
    if (f.kind === 'multi_select' || (f.kind === 'relation' && !f.builtin)) {
      const cur = (f.get(r) as string[]).filter((x) => x !== from);
      ctx.set(r, f, to ? [...new Set([...cur, to])] : cur);
    } else if (f.kind === 'relation') ctx.set(r, f, to ? [to] : []);
    else if (f.kind === 'checkbox') ctx.set(r, f, gid === 'true');
    else ctx.set(r, f, to);
  };
  return (
    <div className="db-board">
      {groups.map((g) => (
        <div key={g.id} className={`db-col${over === g.id ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(g.id); }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(g.id, e)}>
          <div className="db-colhead"><span className="db-gdot" style={{ background: g.color ?? 'var(--line, #ccc)' }} />{g.label}<span className="count">{g.rows.length}</span></div>
          {g.rows.map((r) => (
            <button key={r.id} type="button" className="db-card" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', `${r.id}|${g.id}`)} onClick={() => ctx.openRow(r)}>
              {ctx.entity === 'artwork' && <span className="db-cardimg"><ArtImage a={r as unknown as Artwork} /></span>}
              <b>{titleOf(ctx.entity, r)}</b><Props ctx={ctx} r={r} max={4} />
            </button>
          ))}
          <button type="button" className="btn btn-ghost btn-sm db-coladd" onClick={() => ctx.add('', g.id === '_none' ? [] : [{ f, v: groupVal(f, g.id) }])}><Plus size={13} />New</button>
        </div>
      ))}
    </div>
  );
}

function CalendarLayout({ ctx, data, f }: { ctx: Ctx; data: Row[]; f: Field }) {
  const [month, setMonth] = useState(() => todayKey().slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const dow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Pazartesi başlar
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((dow + days) / 7) * 7 }, (_, i) => addDays(first, i - dow));
  const byDay = new Map<string, Row[]>();
  for (const r of data) { const v = f.get(r); if (v) { const k = String(v).slice(0, 10); byDay.set(k, [...(byDay.get(k) ?? []), r]); } }
  const undated = data.filter((r) => isEmpty(f.get(r)));
  const shift = (d: number) => { const dt = new Date(Date.UTC(y, m - 1 + d, 1)); setMonth(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`); };
  const today = todayKey();
  const drop = (day: string, e: React.DragEvent) => { e.preventDefault(); const r = data.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (r && !f.readonly) ctx.set(r, f, day); };
  return (
    <div className="db-cal-wrap">
      <div className="db-calbar">
        <button type="button" className="btn btn-ghost icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={16} /></button>
        <b>{new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b>
        <button type="button" className="btn btn-ghost icon-btn" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={16} /></button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(today.slice(0, 7))}><CalendarDays size={13} />Today</button>
        <span className="small muted">by {f.name}</span>
      </div>
      <div className="db-cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="db-calh">{d}</div>)}
        {cells.map((d) => { const items = byDay.get(d) ?? []; return (
          <div key={d} className={`db-day${d.slice(0, 7) !== month ? ' out' : ''}${d === today ? ' today' : ''}${items.length ? '' : ' empty'}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(d, e)}>
            <div className="db-dayh"><span className={d === today ? 'bugun-top' : undefined} data-g={d === today ? 'dial' : undefined}>{Number(d.slice(8))}</span><span className="db-daylong">{fmtDate(d)}</span>
              {!f.readonly && <button type="button" className="db-mini" aria-label={`New on ${fmtDate(d)}`} title="New" onClick={() => ctx.add('', [{ f, v: d }])}><Plus size={12} /></button>}</div>
            {items.map((r) => <button key={r.id} type="button" className="db-calitem" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', r.id)} onClick={() => ctx.openRow(r)}>{titleOf(ctx.entity, r)}</button>)}
          </div>
        ); })}
      </div>
      {!!undated.length && (
        <details className="db-undated"><summary className="small"><GalleryHorizontalEnd size={13} /> No {f.name.toLowerCase()} · {undated.length}</summary>
          <div className="db-chips">{undated.slice(0, 80).map((r) => <button key={r.id} type="button" className="db-calitem" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', r.id)} onClick={() => ctx.openRow(r)}>{titleOf(ctx.entity, r)}</button>)}</div>
        </details>
      )}
    </div>
  );
}
