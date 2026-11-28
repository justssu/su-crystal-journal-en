// Özellikler + görünümler (Notion tarzı veritabanları): her liste için yerleşik alanlar + kullanıcının eklediği alanlar
// (property_defs, değerler satırın props jsonb sütununda) ve kayıtlı görünümler (saved_views).
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { Briefcase, CheckSquare, Frame, Landmark, Lightbulb, Users } from 'lucide-react';
import { supabase, slugify } from './supabase';
import { addDays, todayKey } from './dates';
import {
  CONTACT_CATEGORY_LABEL, IDEA_CATEGORY_LABEL, OPP_KIND_LABEL, OPP_STATUS_COLOR, OPP_STATUS_LABEL, PRIORITY_LABEL, PRIORITY_ORDER,
  PROJECT_STATUS_LABEL, STATUS_LABEL, TASK_CATEGORIES,
} from './types';
import { ART_STATUS_COLOR, ART_STATUS_LABEL } from './artworks';

export type EntityType = 'task' | 'artwork' | 'opportunity' | 'contact' | 'project' | 'idea';
export type RelTarget = EntityType | 'page';
export type PropKind = 'text' | 'number' | 'select' | 'multi_select' | 'date' | 'checkbox' | 'url' | 'relation';
export type Layout = 'table' | 'board' | 'calendar' | 'gallery' | 'list';
export interface SelectOpt { id: string; label: string; color: string }
export interface PropDef { id: string; entity_type: EntityType; name: string; kind: PropKind; options: SelectOpt[]; relation_to: RelTarget | null; position: number }
export type Row = Record<string, unknown> & { id: string; props?: Record<string, unknown> };

export interface Field {
  key: string; name: string; kind: PropKind; options?: SelectOpt[]; relation_to?: RelTarget | null;
  builtin?: boolean; readonly?: boolean; multi?: boolean; def?: PropDef;
  get: (r: Row) => unknown;
  /** Yerleşik alan: tabloya yazılacak yama. */
  patch?: (v: unknown, r: Row) => Record<string, unknown>;
}

export type FilterOp = 'contains' | 'not_contains' | 'is' | 'is_not' | 'empty' | 'not_empty' | 'gt' | 'lt' | 'gte' | 'lte'
  | 'before' | 'after' | 'past' | 'future' | 'today' | 'next7' | 'checked' | 'unchecked';
export interface Filter { field: string; op: FilterOp; value?: unknown }
export interface SortRule { field: string; dir: 'asc' | 'desc' }
export interface ViewConfig {
  filters?: Filter[]; match?: 'all' | 'any'; sorts?: SortRule[]; group_by?: string | null; date_by?: string | null;
  visible?: string[]; hidden?: string[]; widths?: Record<string, number>; search?: string; hide_empty_groups?: boolean;
}
export interface SavedView { id: string; entity_type: EntityType; name: string; icon: string | null; layout: Layout; config: ViewConfig; position: number }

export const PALETTE = ['#E2558C', '#9B6FE0', '#1FA9A6', '#F28A5C', '#2E9E6E', '#D2455A', '#C4A8B8', '#8FDCE8', '#E8B44C', '#6C8AE4'];
export const KIND_LABEL: Record<PropKind, string> = { text: 'Text', number: 'Number', select: 'Select', multi_select: 'Multi-select', date: 'Date', checkbox: 'Checkbox', url: 'Link', relation: 'Relation' };
export const LAYOUT_LABEL: Record<Layout, string> = { table: 'Table', board: 'Board', calendar: 'Calendar', gallery: 'Gallery', list: 'List' };

const opts = (m: Record<string, string>, colors?: Record<string, string>): SelectOpt[] =>
  Object.entries(m).map(([id, label], i) => ({ id, label, color: colors?.[id] ?? PALETTE[i % PALETTE.length] }));
const str = (k: string) => (r: Row) => (r[k] as string | null) ?? null;
const one = (k: string) => ({ get: (r: Row) => (r[k] ? [r[k] as string] : []), patch: (v: unknown) => ({ [k]: (v as string[])[0] ?? null }) });
const set = (k: string) => (v: unknown) => ({ [k]: v === '' ? null : v });
const PRI_COLORS = { urgent: '#D2455A', high: '#F28A5C', medium: '#E8B44C', low: '#8FDCE8' };
const TASK_ST_COLORS = { todo: '#9B6FE0', doing: '#1FA9A6', done: '#2E9E6E', postponed: '#F28A5C', cancelled: '#C4A8B8' };

export interface EntityCfg {
  type: EntityType; table: string; label: string; plural: string; Icon: LucideIcon; key: unknown[]; titleKey: string;
  fields: Field[]; href?: (r: Row) => string; newRow: (title: string) => Record<string, unknown>;
}

export const ENTITIES: Record<EntityType, EntityCfg> = {
  task: {
    type: 'task', table: 'tasks', label: 'Task', plural: 'Tasks', Icon: CheckSquare, key: ['tasks', 'all'], titleKey: 'title',
    newRow: (title) => ({ title }),
    fields: [
      { key: 'title', name: 'Title', kind: 'text', builtin: true, get: str('title'), patch: (v) => ({ title: String(v || 'Untitled') }) },
      { key: 'status', name: 'Status', kind: 'select', builtin: true, options: opts(STATUS_LABEL, TASK_ST_COLORS), get: str('status'),
        patch: (v) => ({ status: v || 'todo', completed_at: v === 'done' ? new Date().toISOString() : null }) },
      { key: 'priority', name: 'Priority', kind: 'select', builtin: true, options: opts(PRIORITY_LABEL, PRI_COLORS), get: str('priority'), patch: (v) => ({ priority: v || 'medium' }) },
      { key: 'due_date', name: 'Due date', kind: 'date', builtin: true, get: (r) => (r.due_date as string) ?? (r.starts_at ? String(r.starts_at).slice(0, 10) : null), patch: set('due_date') },
      { key: 'category', name: 'Category', kind: 'select', builtin: true, options: TASK_CATEGORIES.map((c, i) => ({ id: c, label: c, color: PALETTE[i % PALETTE.length] })), get: str('category'), patch: set('category') },
      { key: 'project_id', name: 'Project', kind: 'relation', relation_to: 'project', builtin: true, ...one('project_id') },
      { key: 'contact_id', name: 'Contact', kind: 'relation', relation_to: 'contact', builtin: true, ...one('contact_id') },
      { key: 'opportunity_id', name: 'Opportunity', kind: 'relation', relation_to: 'opportunity', builtin: true, ...one('opportunity_id') },
      { key: 'description', name: 'Notes', kind: 'text', builtin: true, get: str('description'), patch: set('description') },
      { key: 'created_at', name: 'Created', kind: 'date', builtin: true, readonly: true, get: (r) => String(r.created_at ?? '').slice(0, 10) || null },
    ],
  },
  artwork: {
    type: 'artwork', table: 'artworks', label: 'Artwork', plural: 'Artworks', Icon: Frame, key: ['artworks'], titleKey: 'title',
    href: (r) => `/artworks/${r.id}`, newRow: (title) => ({ title, year: new Date().getFullYear() }),
    fields: [
      { key: 'title', name: 'Title', kind: 'text', builtin: true, get: str('title'), patch: (v) => ({ title: String(v || 'Untitled artwork') }) },
      { key: 'status', name: 'Status', kind: 'select', builtin: true, options: opts(ART_STATUS_LABEL, ART_STATUS_COLOR), get: str('status'), patch: (v) => ({ status: v || 'studio' }) },
      { key: 'year', name: 'Year', kind: 'number', builtin: true, get: (r) => r.year ?? null, patch: set('year') },
      { key: 'technique', name: 'Technique', kind: 'text', builtin: true, get: str('technique'), patch: set('technique') },
      { key: 'dimensions', name: 'Dimensions', kind: 'text', builtin: true, get: str('dimensions'), patch: set('dimensions') },
      { key: 'price', name: 'Price', kind: 'number', builtin: true, get: (r) => (r.price == null ? null : Number(r.price)), patch: set('price') },
      { key: 'location', name: 'Location', kind: 'text', builtin: true, get: str('location'), patch: set('location') },
      { key: 'project_id', name: 'Project', kind: 'relation', relation_to: 'project', builtin: true, ...one('project_id') },
      { key: 'buyer_contact_id', name: 'Buyer', kind: 'relation', relation_to: 'contact', builtin: true, ...one('buyer_contact_id') },
      { key: 'sold_at', name: 'Sold on', kind: 'date', builtin: true, get: str('sold_at'), patch: set('sold_at') },
      { key: 'created_at', name: 'Created', kind: 'date', builtin: true, readonly: true, get: (r) => String(r.created_at ?? '').slice(0, 10) || null },
    ],
  },
  opportunity: {
    type: 'opportunity', table: 'opportunities', label: 'Opportunity', plural: 'Opportunities', Icon: Landmark, key: ['opps', 'list'], titleKey: 'title',
    href: (r) => `/opportunities/${r.id}`, newRow: (title) => ({ title }),
    fields: [
      { key: 'title', name: 'Title', kind: 'text', builtin: true, get: str('title'), patch: (v) => ({ title: String(v || 'Untitled') }) },
      { key: 'status', name: 'Status', kind: 'select', builtin: true, options: opts(OPP_STATUS_LABEL, OPP_STATUS_COLOR), get: str('status'), patch: (v) => ({ status: v || 'to_review' }) },
      { key: 'kind', name: 'Type', kind: 'select', builtin: true, options: opts(OPP_KIND_LABEL), get: str('kind'), patch: (v) => ({ kind: v || 'exhibition' }) },
      { key: 'organization', name: 'Organization', kind: 'text', builtin: true, get: str('organization'), patch: set('organization') },
      { key: 'city', name: 'City', kind: 'text', builtin: true, get: str('city'), patch: set('city') },
      { key: 'country', name: 'Country', kind: 'text', builtin: true, get: str('country'), patch: set('country') },
      { key: 'fee_amount', name: 'Fee', kind: 'number', builtin: true, get: (r) => (r.fee_amount == null ? null : Number(r.fee_amount)), patch: set('fee_amount') },
      { key: 'application_url', name: 'Application link', kind: 'url', builtin: true, get: str('application_url'), patch: set('application_url') },
      { key: 'created_at', name: 'Created', kind: 'date', builtin: true, readonly: true, get: (r) => String(r.created_at ?? '').slice(0, 10) || null },
    ],
  },
  contact: {
    type: 'contact', table: 'contacts', label: 'Contact', plural: 'Contacts', Icon: Users, key: ['contacts'], titleKey: 'name',
    newRow: (title) => ({ name: title }),
    fields: [
      { key: 'name', name: 'Name', kind: 'text', builtin: true, get: str('name'), patch: (v) => ({ name: String(v || 'Unnamed') }) },
      { key: 'category', name: 'Category', kind: 'select', builtin: true, options: opts(CONTACT_CATEGORY_LABEL), get: str('category'), patch: (v) => ({ category: v || 'other' }) },
      { key: 'organization', name: 'Organization', kind: 'text', builtin: true, get: str('organization'), patch: set('organization') },
      { key: 'email', name: 'Email', kind: 'text', builtin: true, get: str('email'), patch: set('email') },
      { key: 'phone', name: 'Phone', kind: 'text', builtin: true, get: str('phone'), patch: set('phone') },
      { key: 'website', name: 'Website', kind: 'url', builtin: true, get: str('website'), patch: set('website') },
      { key: 'follow_up_date', name: 'Follow-up', kind: 'date', builtin: true, get: str('follow_up_date'), patch: set('follow_up_date') },
      { key: 'last_contact_at', name: 'Last contact', kind: 'date', builtin: true, readonly: true, get: (r) => (r.last_contact_at ? String(r.last_contact_at).slice(0, 10) : null) },
      { key: 'notes', name: 'Notes', kind: 'text', builtin: true, get: str('notes'), patch: set('notes') },
    ],
  },
  project: {
    type: 'project', table: 'projects', label: 'Project', plural: 'Projects', Icon: Briefcase, key: ['projects'], titleKey: 'title',
    href: (r) => `/projects/${r.slug}`, newRow: (title) => ({ title, slug: `${slugify(title) || 'project'}-${Date.now().toString(36)}` }),
    fields: [
      { key: 'title', name: 'Title', kind: 'text', builtin: true, get: str('title'), patch: (v) => ({ title: String(v || 'Untitled') }) },
      { key: 'status', name: 'Status', kind: 'select', builtin: true, options: opts(PROJECT_STATUS_LABEL), get: str('status'), patch: (v) => ({ status: v || 'idea' }) },
      { key: 'priority', name: 'Priority', kind: 'select', builtin: true, options: opts(PRIORITY_LABEL, PRI_COLORS), get: str('priority'), patch: (v) => ({ priority: v || 'medium' }) },
      { key: 'start_date', name: 'Start', kind: 'date', builtin: true, get: str('start_date'), patch: set('start_date') },
      { key: 'target_date', name: 'Target date', kind: 'date', builtin: true, get: str('target_date'), patch: set('target_date') },
      { key: 'description', name: 'Description', kind: 'text', builtin: true, get: str('description'), patch: set('description') },
    ],
  },
  idea: {
    type: 'idea', table: 'ideas', label: 'Idea', plural: 'Ideas', Icon: Lightbulb, key: ['ideas'], titleKey: 'title',
    newRow: (title) => ({ title }),
    fields: [
      { key: 'title', name: 'Title', kind: 'text', builtin: true, get: str('title'), patch: (v) => ({ title: String(v || 'Untitled') }) },
      { key: 'category', name: 'Category', kind: 'select', builtin: true, options: opts(IDEA_CATEGORY_LABEL), get: str('category'), patch: (v) => ({ category: v || 'art' }) },
      { key: 'status', name: 'Status', kind: 'select', builtin: true, options: opts({ new: 'New', developing: 'Developing', converted: 'Became a project', archived: 'Archived' }), get: str('status'), patch: (v) => ({ status: v || 'new' }) },
      { key: 'project_id', name: 'Project', kind: 'relation', relation_to: 'project', builtin: true, ...one('project_id') },
      { key: 'body', name: 'Notes', kind: 'text', builtin: true, get: str('body'), patch: set('body') },
      { key: 'created_at', name: 'Created', kind: 'date', builtin: true, readonly: true, get: (r) => String(r.created_at ?? '').slice(0, 10) || null },
    ],
  },
};
export const ENTITY_LIST = Object.values(ENTITIES);
export const titleOf = (e: EntityType, r: Row) => String(r[ENTITIES[e].titleKey] ?? '') || 'Untitled';

// ── Veri ──────────────────────────────────────────────
const ORDER: Record<EntityType, [string, boolean]> = {
  task: ['created_at', false], artwork: ['created_at', false], opportunity: ['created_at', false],
  contact: ['name', true], project: ['updated_at', false], idea: ['created_at', false],
};
/** Aynı sorgu anahtarları (useTasks, useArtworks…) paylaşılır: Realtime ve diğer ekranlar aynı önbelleği günceller. */
export function useEntityRows(e: EntityType | null | undefined) {
  const cfg = e ? ENTITIES[e] : null;
  return useQuery({
    queryKey: cfg?.key ?? ['none'], enabled: !!cfg,
    queryFn: async () => {
      const [col, asc] = ORDER[e!];
      const { data, error } = await supabase.from(cfg!.table).select('*').is('deleted_at', null).order(col, { ascending: asc }).limit(3000);
      if (error) throw error; return data as Row[];
    },
  });
}
export function usePropDefs(e?: EntityType) {
  const q = useQuery({
    queryKey: ['propdefs'],
    queryFn: async () => {
      const { data, error } = await supabase.from('property_defs').select('*').is('deleted_at', null).order('position');
      if (error) throw error; return data as PropDef[];
    },
  });
  return { ...q, data: useMemo(() => (q.data ?? []).filter((d) => !e || d.entity_type === e), [q.data, e]) };
}
export function useSavedViews(e?: EntityType) {
  const q = useQuery({
    queryKey: ['views'],
    queryFn: async () => {
      const { data, error } = await supabase.from('saved_views').select('*').is('deleted_at', null).order('position');
      if (error) throw error; return data as SavedView[];
    },
  });
  return { ...q, data: useMemo(() => (q.data ?? []).filter((v) => !e || v.entity_type === e), [q.data, e]) };
}

/** Yerleşik + özel alanlar (özel alanların anahtarı `p:<id>`). */
export function useFields(e: EntityType) {
  const defs = usePropDefs(e);
  return useMemo<Field[]>(() => [
    ...ENTITIES[e].fields,
    ...defs.data.map((d): Field => ({
      key: `p:${d.id}`, name: d.name, kind: d.kind, options: d.options, relation_to: d.relation_to, def: d, multi: true,
      get: (r) => r.props?.[d.id] ?? (d.kind === 'multi_select' || d.kind === 'relation' ? [] : null),
    })),
  ], [e, defs.data]);
}

/** Bir alanın değerini yazar: önce önbellek (anında), sonra sunucu. */
export function useSetValue(e: EntityType) {
  const qc = useQueryClient();
  const cfg = ENTITIES[e];
  return async (row: Row, f: Field, v: unknown) => {
    if (f.readonly) return;
    const patch = f.builtin ? f.patch!(v, row) : null;
    qc.setQueryData<Row[]>(cfg.key, (old) => old?.map((r) => (r.id !== row.id ? r : patch ? { ...r, ...patch } : { ...r, props: { ...(r.props ?? {}), [f.def!.id]: v } })));
    const { error } = patch
      ? await supabase.from(cfg.table).update(patch).eq('id', row.id)
      : await supabase.rpc('set_prop', { p_table: cfg.table, p_id: row.id, p_key: f.def!.id, p_value: isEmpty(v) ? null : v });
    if (error) { qc.invalidateQueries({ queryKey: cfg.key }); throw error; }
    if (e === 'task') ['cal', 'year', 'progress'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  };
}
export function useCreateRow(e: EntityType) {
  const qc = useQueryClient();
  const cfg = ENTITIES[e];
  return async (title: string, values: { f: Field; v: unknown }[] = []) => {
    const row: Record<string, unknown> = { ...cfg.newRow(title || 'Untitled'), props: {} };
    for (const { f, v } of values) {
      if (f.builtin && f.patch && !f.readonly) Object.assign(row, f.patch(v, row as Row));
      else if (f.def) (row.props as Record<string, unknown>)[f.def.id] = v;
    }
    const { data, error } = await supabase.from(cfg.table).insert(row).select().single();
    if (error) throw error;
    qc.setQueryData<Row[]>(cfg.key, (old) => (old ? [data as Row, ...old] : old));
    qc.invalidateQueries({ queryKey: cfg.key });
    return data as Row;
  };
}
export function useDeleteRow(e: EntityType) {
  const qc = useQueryClient();
  const cfg = ENTITIES[e];
  return async (id: string) => {
    qc.setQueryData<Row[]>(cfg.key, (old) => old?.filter((r) => r.id !== id));
    const { error } = await supabase.from(cfg.table).update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (error) { qc.invalidateQueries({ queryKey: cfg.key }); throw error; }
  };
}

export function useDefMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, row, del }: { id?: string; row?: Partial<PropDef>; del?: boolean }) => {
      if (del) { const { error } = await supabase.from('property_defs').update({ deleted_at: new Date().toISOString() }).eq('id', id!); if (error) throw error; return null; }
      const { data, error } = id ? await supabase.from('property_defs').update(row!).eq('id', id).select().single() : await supabase.from('property_defs').insert(row!).select().single();
      if (error) throw error; return data as PropDef;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propdefs'] }),
  });
}
export function useViewMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, row, del }: { id?: string; row?: Partial<SavedView>; del?: boolean }) => {
      if (del) { const { error } = await supabase.from('saved_views').update({ deleted_at: new Date().toISOString() }).eq('id', id!); if (error) throw error; return null; }
      const { data, error } = id ? await supabase.from('saved_views').update(row!).eq('id', id).select().single() : await supabase.from('saved_views').insert(row!).select().single();
      if (error) throw error; return data as SavedView;
    },
    onMutate: ({ id, row, del }) => {
      if (!id) return;
      qc.setQueryData<SavedView[]>(['views'], (old) => (del ? old?.filter((v) => v.id !== id) : old?.map((v) => (v.id === id ? { ...v, ...row } as SavedView : v))));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['views'] }),
  });
}

// ── Filtre / sıralama / gruplama ──────────────────────
export const isEmpty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && !v.length);
export const OPS: Record<PropKind, FilterOp[]> = {
  text: ['contains', 'not_contains', 'is', 'empty', 'not_empty'],
  url: ['contains', 'empty', 'not_empty'],
  number: ['is', 'is_not', 'gt', 'lt', 'gte', 'lte', 'empty', 'not_empty'],
  select: ['is', 'is_not', 'empty', 'not_empty'],
  multi_select: ['contains', 'not_contains', 'empty', 'not_empty'],
  relation: ['contains', 'not_contains', 'empty', 'not_empty'],
  date: ['is', 'before', 'after', 'today', 'next7', 'past', 'future', 'empty', 'not_empty'],
  checkbox: ['checked', 'unchecked'],
};
export const OP_LABEL: Record<FilterOp, string> = {
  contains: 'contains', not_contains: 'does not contain', is: 'is', is_not: 'is not', empty: 'is empty', not_empty: 'is not empty',
  gt: '>', lt: '<', gte: '≥', lte: '≤', before: 'is before', after: 'is after', past: 'is in the past', future: 'is in the future',
  today: 'is today', next7: 'is in the next 7 days', checked: 'is checked', unchecked: 'is not checked',
};
export const opNeedsValue = (op: FilterOp) => !['empty', 'not_empty', 'past', 'future', 'today', 'next7', 'checked', 'unchecked'].includes(op);

function test(f: Field, flt: Filter, r: Row): boolean {
  const v = f.get(r), w = flt.value;
  const low = (x: unknown) => String(x ?? '').toLocaleLowerCase('en');
  switch (flt.op) {
    case 'empty': return isEmpty(v);
    case 'not_empty': return !isEmpty(v);
    case 'checked': return v === true;
    case 'unchecked': return v !== true;
    case 'contains': return Array.isArray(v) ? (w == null || w === '' ? true : v.includes(w)) : low(v).includes(low(w));
    case 'not_contains': return Array.isArray(v) ? !v.includes(w) : !low(v).includes(low(w));
    case 'is': return f.kind === 'number' ? Number(v) === Number(w) : f.kind === 'text' ? low(v) === low(w) : v === w;
    case 'is_not': return f.kind === 'number' ? Number(v) !== Number(w) : v !== w;
    case 'gt': return v != null && Number(v) > Number(w);
    case 'lt': return v != null && Number(v) < Number(w);
    case 'gte': return v != null && Number(v) >= Number(w);
    case 'lte': return v != null && Number(v) <= Number(w);
    case 'before': return !!v && String(v) < String(w);
    case 'after': return !!v && String(v) > String(w);
    case 'past': return !!v && String(v) < todayKey();
    case 'future': return !!v && String(v) > todayKey();
    case 'today': return v === todayKey();
    case 'next7': return !!v && String(v) >= todayKey() && String(v) <= addDays(todayKey(), 7);
  }
  return true;
}
export function cmp(f: Field, a: Row, b: Row): number {
  const x = f.get(a), y = f.get(b);
  if (isEmpty(x) && isEmpty(y)) return 0;
  if (isEmpty(x)) return 1;
  if (isEmpty(y)) return -1;
  if (f.kind === 'number') return Number(x) - Number(y);
  if (f.kind === 'checkbox') return (x ? 0 : 1) - (y ? 0 : 1);
  if (f.kind === 'select' && f.options) {
    if (f.key === 'priority') return (PRIORITY_ORDER as Record<string, number>)[x as string] - (PRIORITY_ORDER as Record<string, number>)[y as string];
    return f.options.findIndex((o) => o.id === x) - f.options.findIndex((o) => o.id === y);
  }
  return String(Array.isArray(x) ? x[0] : x).localeCompare(String(Array.isArray(y) ? y[0] : y), 'en', { sensitivity: 'base', numeric: true });
}
export function applyView(rows: Row[], fields: Field[], cfg: ViewConfig, titleOfRow: (r: Row) => string): Row[] {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const flts = (cfg.filters ?? []).filter((x) => byKey.has(x.field) && (!opNeedsValue(x.op) || !isEmpty(x.value)));
  const q = (cfg.search ?? '').trim().toLocaleLowerCase('en');
  let out = rows.filter((r) => {
    if (q && !titleOfRow(r).toLocaleLowerCase('en').includes(q)) return false;
    if (!flts.length) return true;
    const res = flts.map((x) => test(byKey.get(x.field)!, x, r));
    return cfg.match === 'any' ? res.some(Boolean) : res.every(Boolean);
  });
  const sorts = (cfg.sorts ?? []).filter((s) => byKey.has(s.field));
  if (sorts.length) {
    out = [...out].sort((a, b) => {
      for (const s of sorts) { const c = cmp(byKey.get(s.field)!, a, b); if (c) return s.dir === 'desc' ? -c : c; }
      return 0;
    });
  } else out = [...out].sort((a, b) => ((a.position as number) ?? 1e9) - ((b.position as number) ?? 1e9));
  return out;
}
export interface Group { id: string; label: string; color?: string; rows: Row[] }
export function groupRows(rows: Row[], f: Field | undefined, relTitle: (id: string) => string): Group[] {
  if (!f) return [{ id: '_all', label: '', rows }];
  const m = new Map<string, Group>();
  const add = (id: string, label: string, color: string | undefined, r: Row) => { if (!m.has(id)) m.set(id, { id, label, color, rows: [] }); m.get(id)!.rows.push(r); };
  if (f.options) f.options.forEach((o) => m.set(o.id, { id: o.id, label: o.label, color: o.color, rows: [] }));
  if (f.kind === 'checkbox') { m.set('true', { id: 'true', label: f.name, rows: [] }); m.set('false', { id: 'false', label: `Not ${f.name.toLowerCase()}`, rows: [] }); }
  for (const r of rows) {
    const v = f.get(r);
    if (f.kind === 'checkbox') { add(v ? 'true' : 'false', '', undefined, r); continue; }
    const vals = Array.isArray(v) ? v as string[] : isEmpty(v) ? [] : [f.kind === 'date' ? String(v).slice(0, 7) : String(v)];
    if (!vals.length) { add('_none', `No ${f.name.toLowerCase()}`, undefined, r); continue; }
    for (const x of vals) {
      const o = f.options?.find((y) => y.id === x);
      add(x, o?.label ?? (f.kind === 'relation' ? relTitle(x) : f.kind === 'date' ? monthLabel(x) : x), o?.color, r);
    }
  }
  const out = [...m.values()];
  if (f.kind === 'date') out.sort((a, b) => a.id.localeCompare(b.id));
  const none = out.findIndex((g) => g.id === '_none');
  if (none >= 0) out.push(...out.splice(none, 1));
  return out;
}
const monthLabel = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
export const newOptId = () => Math.random().toString(36).slice(2, 9);
