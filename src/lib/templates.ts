// Şablonlar: yerleşik (kodda) + kendi şablonların (templates tablosu). Sayfa ağacı, günlük, proje, fırsat ve fikir.
// Bir kaydı şablona çevirmek = anlık görüntü (capture*); şablondan kayıt üretmek = apply*. Kopyalama aynı motoru kullanır.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase, slugify } from './supabase';
import { ensureJournalPage } from './data';
import { useProfile } from './data';
import { usePrefsWriter } from './ui';
import { CONTACT_CATEGORY_LABEL, PRIORITY_LABEL, type BlockType, type Page, type PageBlock, type Project } from './types';
import { ART_STATUS_LABEL } from './artworks';

export type RowKind = 'task' | 'contact' | 'artwork' | 'event';
/** Şablon türleri: neyi oluşturur. Sayfa ve günlük şablonları birbirinin yerine de kullanılabilir (seçicide ikisi de görünür). */
export type TemplateKind = 'page' | 'journal' | 'project' | 'opportunity' | 'idea' | RowKind;
export type DefaultKey = TemplateKind;
export const KIND_LABEL: Record<TemplateKind, string> = { page: 'Page', journal: 'Journal day', project: 'Project', opportunity: 'Opportunity', idea: 'Idea', task: 'Task', contact: 'Contact', artwork: 'Artwork', event: 'Event' };
export const KIND_PLURAL: Record<TemplateKind, string> = { page: 'Pages', journal: 'Journal days', project: 'Projects', opportunity: 'Opportunities', idea: 'Ideas', task: 'Tasks', contact: 'Contacts', artwork: 'Artworks', event: 'Events' };
export const KIND_ORDER: TemplateKind[] = ['journal', 'page', 'project', 'opportunity', 'idea', 'task', 'contact', 'artwork', 'event'];
export const KIND_ICON: Record<TemplateKind, string> = { page: '📄', journal: '📔', project: '✦', opportunity: '📣', idea: '💡', task: '✅', contact: '👤', artwork: '🖼️', event: '📅' };
export const isRowKind = (k: TemplateKind): k is RowKind => k === 'task' || k === 'contact' || k === 'artwork' || k === 'event';
export const isPageKind = (k: TemplateKind) => k === 'page' || k === 'journal';

export interface FieldDef { key: string; label: string; type: 'text' | 'area' | 'select' | 'number' | 'bool'; options?: [string, string][] }
export const ROW_TABLE: Record<RowKind, string> = { task: 'tasks', contact: 'contacts', artwork: 'artworks', event: 'events' };
export const ROW_FIELDS: Record<RowKind, FieldDef[]> = {
  task: [
    { key: 'title', label: 'Title', type: 'text' }, { key: 'description', label: 'Details', type: 'area' },
    { key: 'priority', label: 'Priority', type: 'select', options: Object.entries(PRIORITY_LABEL) as [string, string][] },
    { key: 'category', label: 'Category', type: 'text' }, { key: 'rrule', label: 'Repeat rule (RRULE, optional)', type: 'text' },
  ],
  contact: [
    { key: 'name', label: 'Name', type: 'text' }, { key: 'organization', label: 'Organization', type: 'text' },
    { key: 'category', label: 'Category', type: 'select', options: Object.entries(CONTACT_CATEGORY_LABEL) as [string, string][] },
    { key: 'email', label: 'Email', type: 'text' }, { key: 'phone', label: 'Phone', type: 'text' }, { key: 'website', label: 'Website', type: 'text' },
    { key: 'expected_response', label: 'Expected reply', type: 'text' }, { key: 'notes', label: 'Notes', type: 'area' },
  ],
  artwork: [
    { key: 'title', label: 'Title', type: 'text' }, { key: 'year', label: 'Year', type: 'number' }, { key: 'technique', label: 'Technique', type: 'text' },
    { key: 'dimensions', label: 'Dimensions', type: 'text' }, { key: 'edition', label: 'Edition', type: 'text' },
    { key: 'status', label: 'Status', type: 'select', options: Object.entries(ART_STATUS_LABEL) as [string, string][] },
    { key: 'location', label: 'Location', type: 'text' }, { key: 'price', label: 'Price', type: 'number' }, { key: 'currency', label: 'Currency', type: 'text' },
    { key: 'description', label: 'Description', type: 'area' }, { key: 'notes', label: 'Notes', type: 'area' },
  ],
  event: [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'kind', label: 'Type', type: 'select', options: [['meeting', 'Meeting'], ['exhibition', 'Exhibition'], ['fair', 'Fair'], ['creative', 'Creative'], ['personal', 'Personal'], ['break', 'Break'], ['other', 'Other']] },
    { key: 'location', label: 'Location', type: 'text' }, { key: 'duration_min', label: 'Duration (minutes)', type: 'number' }, { key: 'all_day', label: 'All day', type: 'bool' },
    { key: 'description', label: 'Description', type: 'area' },
  ],
};
export interface RowSnap { fields: Record<string, unknown> }

export interface BlockSnap { type: BlockType; content: PageBlock['content']; file_id?: string | null; task_id?: string | null; ref_page_id?: string | null; child?: number }
export interface PageSnap { title?: string; icon?: string | null; cover_file_id?: string | null; blocks: BlockSnap[]; children?: PageSnap[] }
export interface ProjectSnap { title?: string; icon?: string; color?: string; description?: string; priority?: string; pages?: PageSnap[]; tasks?: { title: string; description?: string | null; priority?: string; category?: string | null }[] }
export interface OppSnap { kind?: string; requirements?: string; artwork_requirements?: string; fee_note?: string; notes?: string; required_docs?: string[]; tasks?: { title: string; days_before_deadline?: number }[] }
export interface IdeaSnap { title?: string; body?: string; category?: string }
export type Snap = PageSnap | ProjectSnap | OppSnap | IdeaSnap | RowSnap;

export interface Template { id: string; kind: TemplateKind; name: string; icon: string | null; description: string | null; category?: string | null; content: Snap; position: number; updated_at?: string; builtin?: boolean }

// ── Yerleşik şablonlar ────────────────────────────────
const blk = (type: BlockType, text = '', extra: Partial<PageBlock['content']> = {}): BlockSnap => ({ type, content: { text, ...extra } });
const h2 = (t: string) => blk('h2', t), li = (t: string) => blk('bullet', t), todo = (t: string) => blk('todo', t, { checked: false }), p = (t = '') => blk('text', t);
const note = (t: string) => blk('callout', t);

const PAGE_T: Template[] = [
  // Sayfalar
  { id: 'b:page:ideas', kind: 'page', name: 'Ideas', icon: '💡', description: 'Capture and sort raw ideas.', position: 1, builtin: true, content: { blocks: [note('Write everything down first, judge later.'), h2('Raw ideas'), li(''), h2('Most promising'), li(''), h2('Next step'), todo('')] } },
  { id: 'b:page:research', kind: 'page', name: 'Research', icon: '🔍', description: 'Question, sources and findings.', position: 2, builtin: true, content: { blocks: [h2('Question'), p(''), h2('Sources'), li(''), h2('Findings'), li(''), h2('What it means for my work'), p('')] } },
  { id: 'b:page:designs', kind: 'page', name: 'Designs', icon: '🎨', description: 'Sketches, references and decisions.', position: 3, builtin: true, content: { blocks: [h2('Concept'), p(''), h2('References'), p('Drop images here (type “/image”).'), h2('Decisions'), li('')] } },
  { id: 'b:page:meeting', kind: 'page', name: 'Meeting Notes', icon: '🗒️', description: 'Agenda, notes and action items.', position: 4, builtin: true, content: { blocks: [blk('text', 'Who: ', {}), blk('text', 'When: ', {}), h2('Agenda'), li(''), h2('Notes'), p(''), h2('Action items'), todo('')] } },
  { id: 'b:page:process', kind: 'page', name: 'Production Process', icon: '🛠️', description: 'Steps, materials and progress.', position: 5, builtin: true, content: { blocks: [h2('Materials & tools'), li(''), h2('Steps'), blk('numbered', ''), h2('Progress log'), p(''), h2('Problems & fixes'), li('')] } },
  { id: 'b:page:results', kind: 'page', name: 'Results', icon: '🏁', description: 'Outcome and lessons learned.', position: 6, builtin: true, content: { blocks: [h2('Outcome'), p(''), h2('What worked'), li(''), h2('What I would change'), li(''), h2('Next'), todo('')] } },
];
const pageBlocks = (id: string): BlockSnap[] => (PAGE_T.find((t) => t.id === id)?.content as PageSnap).blocks;
const OTHER_T: Template[] = [
  // Günlük
  { id: 'b:journal:daily', kind: 'journal', name: 'Daily reflection', icon: '🌸', description: 'Priorities, notes and an evening check-in.', position: 1, builtin: true, content: { blocks: [h2('Top 3 today'), todo(''), todo(''), todo(''), h2('Notes'), p(''), h2('Grateful for'), li(''), h2('Evening check-in'), p('What went well? What did I learn?')] } },
  { id: 'b:journal:morning', kind: 'journal', name: 'Morning pages', icon: '☀️', description: 'Free writing to start the day.', position: 2, builtin: true, content: { blocks: [note('Write without stopping for 10 minutes.'), p(''), h2('Intention for today'), p('')] } },
  { id: 'b:journal:studio', kind: 'journal', name: 'Studio day', icon: '🎨', description: 'What I made, what blocked me, what is next.', position: 3, builtin: true, content: { blocks: [h2('Working on'), p(''), h2('Progress'), li(''), h2('Blocked by'), li(''), h2('Tomorrow'), todo('')] } },
  // Projeler
  { id: 'b:project:artwork', kind: 'project', name: 'Artwork project', icon: '🎨', description: 'Ideas → research → production → results.', position: 1, builtin: true, content: {
    icon: '🎨', priority: 'medium',
    pages: [{ title: 'Ideas', icon: '💡', blocks: pageBlocks('b:page:ideas') }, { title: 'Research', icon: '🔍', blocks: pageBlocks('b:page:research') }, { title: 'Production Process', icon: '🛠️', blocks: pageBlocks('b:page:process') }, { title: 'Results', icon: '🏁', blocks: pageBlocks('b:page:results') }],
    tasks: [{ title: 'Write the project brief', priority: 'high' }, { title: 'Collect references' }, { title: 'First sketch or prototype' }, { title: 'Document the result' }] } },
  { id: 'b:project:minimal', kind: 'project', name: 'Simple project', icon: '✦', description: 'Just a brief page and a first task.', position: 2, builtin: true, content: { icon: '✦', pages: [{ title: 'Brief', icon: '📄', blocks: [h2('Goal'), p(''), h2('Scope'), li(''), h2('Deadline & constraints'), p('')] }], tasks: [{ title: 'Define the goal' }] } },
  // Fırsatlar
  { id: 'b:opportunity:opencall', kind: 'opportunity', name: 'Open call', icon: '📣', description: 'Standard application documents and steps.', position: 1, builtin: true, content: {
    kind: 'open_call', required_docs: ['CV', 'Portfolio', 'Artist statement', 'Project proposal', 'Image list with captions'],
    tasks: [{ title: 'Read the call carefully', days_before_deadline: 14 }, { title: 'Prepare the documents', days_before_deadline: 10 }, { title: 'Fill in the application form', days_before_deadline: 3 }, { title: 'Submit and save the confirmation', days_before_deadline: 1 }] } },
  { id: 'b:opportunity:exhibition', kind: 'opportunity', name: 'Exhibition', icon: '🖼️', description: 'Delivery, installation and promotion.', position: 2, builtin: true, content: {
    kind: 'exhibition', required_docs: ['Artwork list', 'Condition reports', 'Installation notes'],
    tasks: [{ title: 'Confirm the artwork list', days_before_deadline: 21 }, { title: 'Plan shipping and insurance', days_before_deadline: 14 }, { title: 'Prepare promotion posts', days_before_deadline: 7 }] } },
  // Fikirler
  { id: 'b:idea:concept', kind: 'idea', name: 'Concept', icon: '💡', description: 'Idea, why it matters, first step.', position: 1, builtin: true, content: { category: 'art', body: 'The idea:\n\nWhy it matters:\n\nMaterials / references:\n\nFirst step:' } },
  { id: 'b:idea:series', kind: 'idea', name: 'Series idea', icon: '🔮', description: 'A body of work in several pieces.', position: 2, builtin: true, content: { category: 'art', body: 'Theme:\n\nNumber of pieces:\n\nCommon thread (colors, motifs, medium):\n\nFirst piece:' } },
];
export const BUILTIN_TEMPLATES: Template[] = [...PAGE_T, ...OTHER_T];

// ── Okuma ─────────────────────────────────────────────
export function useTemplates() {
  return useQuery({
    queryKey: ['templates'],
    queryFn: async () => {
      const { data, error } = await supabase.from('templates').select('id,kind,name,icon,description,category,content,position,updated_at').is('deleted_at', null).order('position').order('created_at');
      if (error) throw error;
      return data as Template[];
    },
    retry: false,
  });
}
/** Bir tür için: kendi şablonların + yerleşikler. `extra`: seçicide ayrıca gösterilecek diğer türler (günlük → sayfa şablonları). */
export function useTemplatesFor(kind: TemplateKind, extra: TemplateKind[] = []) {
  const q = useTemplates();
  const profile = useProfile();
  const defId = profile.data?.ui_prefs?.default_templates?.[kind] ?? null;
  const kinds = [kind, ...extra];
  const order = (t: Template) => kinds.indexOf(t.kind);
  const mine = (q.data ?? []).filter((t) => kinds.includes(t.kind)).sort((a, b) => order(a) - order(b));
  const builtin = BUILTIN_TEMPLATES.filter((t) => kinds.includes(t.kind)).sort((a, b) => order(a) - order(b) || a.position - b.position);
  return { mine, builtin, all: [...mine, ...builtin], defId, missing: !!q.error, loading: q.isLoading };
}
export function useDefaultTemplate() {
  const write = usePrefsWriter();
  const ui = useProfile().data?.ui_prefs;
  return {
    get: (kind: DefaultKey) => ui?.default_templates?.[kind] ?? null,
    set: (kind: DefaultKey, id: string | null) => write((u) => { const d = { ...(u.default_templates ?? {}) }; if (id) d[kind] = id; else delete d[kind]; return { ...u, default_templates: d }; }),
  };
}
export function useTemplateMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['templates'] });
  return {
    async save(input: { kind: TemplateKind; name: string; icon: string | null; description: string | null; category?: string | null; content: Snap }, replaceId?: string) {
      const row = { kind: input.kind, name: input.name.trim(), icon: input.icon, description: input.description?.trim() || null, category: input.category?.trim() || null, content: input.content };
      const { data, error } = replaceId
        ? await supabase.from('templates').update(row).eq('id', replaceId).select().single()
        : await supabase.from('templates').insert({ ...row, position: Math.floor(Date.now() / 1000) }).select().single();
      if (error) throw error; refresh(); return data as Template;
    },
    async update(id: string, patch: Partial<Pick<Template, 'name' | 'icon' | 'description' | 'category' | 'content'>>) {
      const { error } = await supabase.from('templates').update(patch).eq('id', id); if (error) throw error; refresh();
    },
    async remove(id: string) {
      const { error } = await supabase.from('templates').update({ deleted_at: new Date().toISOString() }).eq('id', id); if (error) throw error; refresh();
    },
  };
}

// ── Anlık görüntü (capture) ───────────────────────────
type PageRow = Pick<Page, 'id' | 'title' | 'icon' | 'parent_id' | 'project_id' | 'position'> & { cover_file_id?: string | null; journal_day?: string | null };

async function fetchBlocks(pageIds: string[]): Promise<PageBlock[]> {
  const out: PageBlock[] = [];
  for (let i = 0; i < pageIds.length; i += 30) {
    const ids = pageIds.slice(i, i + 30);
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('page_blocks').select('*').in('page_id', ids).order('position').range(from, from + 999);
      if (error) throw error;
      out.push(...(data as PageBlock[]));
      if ((data?.length ?? 0) < 1000) break;
    }
  }
  return out;
}
const byPos = (a: { position: number }, b: { position: number }) => a.position - b.position;

/** Sayfa (ve isteğe bağlı alt sayfalar) → PageSnap. `forTemplate`: görev ve dış sayfa bağlarını atar. */
export async function capturePage(rootId: string, all: PageRow[], opts: { forTemplate?: boolean; withChildren?: boolean } = {}): Promise<PageSnap> {
  const withChildren = opts.withChildren !== false;
  const byParent = new Map<string, PageRow[]>();
  for (const pg of all) if (pg.parent_id) byParent.set(pg.parent_id, [...(byParent.get(pg.parent_id) ?? []), pg]);
  const ids: string[] = [];
  const walk = (id: string) => { ids.push(id); if (withChildren) for (const c of [...(byParent.get(id) ?? [])].sort(byPos)) walk(c.id); };
  walk(rootId);
  const blocks = await fetchBlocks(ids);
  const mk = (id: string): PageSnap => {
    const pg = all.find((x) => x.id === id)!;
    const kids = withChildren ? [...(byParent.get(id) ?? [])].sort(byPos) : [];
    const mine = blocks.filter((b) => b.page_id === id).sort(byPos);
    const snapBlocks: BlockSnap[] = [];
    for (const b of mine) {
      const ci = b.ref_page_id ? kids.findIndex((k) => k.id === b.ref_page_id) : -1;
      if (opts.forTemplate && b.type === 'task') continue;
      const s: BlockSnap = { type: b.type, content: b.content, file_id: b.file_id };
      if (ci >= 0) s.child = ci;
      else if (!opts.forTemplate) { s.task_id = b.task_id; s.ref_page_id = b.ref_page_id; }
      snapBlocks.push(s);
    }
    return { title: pg.title, icon: pg.icon, cover_file_id: pg.cover_file_id ?? null, blocks: snapBlocks, children: kids.map((k) => mk(k.id)) };
  };
  return mk(rootId);
}

export async function captureProject(proj: Project, all: PageRow[], opts: { forTemplate?: boolean } = {}): Promise<ProjectSnap> {
  const mine = all.filter((x) => x.project_id === proj.id && !x.journal_day);
  const roots = mine.filter((x) => !x.parent_id || !mine.some((m) => m.id === x.parent_id)).sort(byPos);
  const pages: PageSnap[] = [];
  for (const r of roots) pages.push(await capturePage(r.id, mine, { forTemplate: opts.forTemplate }));
  const { data: tasks } = await supabase.from('tasks').select('title,description,priority,category,status').eq('project_id', proj.id).is('deleted_at', null).is('parent_task_id', null).neq('status', 'done').neq('status', 'cancelled').order('created_at').limit(200);
  return { title: proj.title, icon: proj.icon ?? '✦', color: proj.color, description: proj.description ?? '', priority: proj.priority, pages,
    tasks: (tasks ?? []).map((t) => ({ title: t.title as string, description: t.description as string | null, priority: t.priority as string, category: t.category as string | null })) };
}

export async function captureOpportunity(id: string): Promise<OppSnap> {
  const { data: o, error } = await supabase.from('opportunities').select('*').eq('id', id).single();
  if (error) throw error;
  const [{ data: dates }, { data: tasks }] = await Promise.all([
    supabase.from('opportunity_dates').select('kind,day').eq('opportunity_id', id),
    supabase.from('tasks').select('title,due_date,status').eq('opportunity_id', id).is('deleted_at', null).neq('status', 'cancelled').order('due_date', { ascending: true, nullsFirst: false }),
  ]);
  const dl = (dates ?? []).find((d) => d.kind === 'deadline')?.day as string | undefined;
  const days = (d: string) => Math.max(0, Math.round((Date.parse(dl!) - Date.parse(d)) / 86400000));
  return {
    kind: o.kind, requirements: o.requirements ?? '', artwork_requirements: o.artwork_requirements ?? '', fee_note: o.fee_note ?? '', notes: o.notes ?? '',
    required_docs: ((o.required_docs ?? []) as { label: string }[]).map((d) => d.label),
    tasks: (tasks ?? []).map((t) => ({ title: t.title as string, days_before_deadline: dl && t.due_date ? days(t.due_date as string) : 3 })),
  };
}
export async function captureIdea(id: string): Promise<IdeaSnap> {
  const { data, error } = await supabase.from('ideas').select('title,body,category').eq('id', id).single();
  if (error) throw error;
  return { title: data.title, body: data.body ?? '', category: data.category };
}

// ── Uygulama (apply) ──────────────────────────────────
let seq = 0;
const nextPos = () => Math.floor(Date.now() / 1000) + (seq++ % 1000);

/** PageSnap'tan sayfa ağacı oluşturur; kök sayfanın id'sini döndürür. */
export async function insertPageTree(snap: PageSnap, at: { project_id: string | null; parent_id: string | null; position?: number; title?: string; keepIds?: boolean }): Promise<string> {
  const { data: pg, error } = await supabase.from('pages').insert({ project_id: at.project_id, parent_id: at.parent_id, title: (at.title ?? snap.title ?? 'Untitled page').slice(0, 200), icon: snap.icon ?? '📄', position: at.position ?? nextPos(), cover_file_id: snap.cover_file_id ?? null }).select('id').single();
  if (error) throw error;
  const childIds: string[] = [];
  for (const c of snap.children ?? []) childIds.push(await insertPageTree(c, { project_id: at.project_id, parent_id: pg.id, position: nextPos() }));
  await writeBlocks(pg.id, snap.blocks, childIds, snap.children);
  return pg.id;
}
async function writeBlocks(pageId: string, blocks: BlockSnap[], childIds: string[], kids?: PageSnap[]) {
  if (!blocks.length) return;
  const rows = blocks.map((b, i) => {
    const child = b.child != null ? childIds[b.child] : null;
    const content = child && kids?.[b.child!] ? { ...b.content, title: `${kids[b.child!].icon ?? '📄'} ${kids[b.child!].title ?? ''}`.trim() } : b.content;
    return { page_id: pageId, type: b.type, content, file_id: b.file_id ?? null, task_id: b.task_id ?? null, ref_page_id: child ?? b.ref_page_id ?? null, position: i + 1 };
  });
  for (let i = 0; i < rows.length; i += 200) { const { error } = await supabase.from('page_blocks').insert(rows.slice(i, i + 200)); if (error) throw error; }
}

export interface Applied { href: string; id: string; label: string }

export async function applyProject(snap: ProjectSnap, title?: string): Promise<{ project: Project }> {
  const t = (title ?? snap.title ?? 'New project').trim() || 'New project';
  const { data: project, error } = await supabase.from('projects').insert({ title: t, slug: `${slugify(t)}-${Date.now().toString(36).slice(-4)}`, status: 'active', priority: snap.priority ?? 'medium', color: snap.color ?? '#E2558C', icon: snap.icon ?? '✦', description: snap.description || null }).select().single();
  if (error) throw error;
  for (const pg of snap.pages ?? []) await insertPageTree(pg, { project_id: project.id, parent_id: null });
  if (snap.tasks?.length) {
    const { error: e2 } = await supabase.from('tasks').insert(snap.tasks.map((x) => ({ title: x.title, description: x.description ?? null, priority: x.priority ?? 'medium', category: x.category ?? null, project_id: project.id })));
    if (e2) throw e2;
  }
  return { project: project as Project };
}

/** Günlük şablonu: o günün sayfasını oluşturur ve (boşsa) şablonu yazar. */
export async function applyJournal(snap: PageSnap, day: string, title: string): Promise<string> {
  const page = await ensureJournalPage(day, title);
  const { count } = await supabase.from('page_blocks').select('id', { count: 'exact', head: true }).eq('page_id', page.id);
  if (!count) {
    const childIds: string[] = [];
    for (const c of snap.children ?? []) childIds.push(await insertPageTree(c, { project_id: null, parent_id: page.id, position: nextPos() }));
    await writeBlocks(page.id, snap.blocks, childIds, snap.children);
  }
  return page.id;
}

export async function applyIdea(snap: IdeaSnap, title?: string) {
  const t = (title ?? snap.title ?? 'New idea').trim() || 'New idea';
  const { data, error } = await supabase.from('ideas').insert({ title: t.slice(0, 200), body: snap.body || null, category: snap.category ?? 'art' }).select().single();
  if (error) throw error;
  return data as { id: string };
}

/** Fırsat şablonundaki alanlar (Opportunities ekleme formuna doldurulur; görevler kayıttan sonra eklenir). */
export async function applyOppTasks(oppId: string, snap: OppSnap, deadline?: string | null) {
  if (!snap.tasks?.length) return;
  const base = deadline ? Date.parse(deadline) : null;
  const rows = snap.tasks.map((t) => ({ title: t.title, opportunity_id: oppId, category: 'Application', priority: 'high', source: 'template',
    due_date: base ? new Date(base - (t.days_before_deadline ?? 0) * 86400000).toISOString().slice(0, 10) : null }));
  const { error } = await supabase.from('tasks').insert(rows);
  if (error) throw error;
}

/** Sayfa şablonunu uygulanabilir PageSnap'e çevirir (başlık/simge yoksa şablon adı/simgesi). */
export const pageSnapOf = (t: Template): PageSnap => { const c = t.content as PageSnap; return { ...c, title: c.title || t.name, icon: c.icon || t.icon || '📄', blocks: c.blocks ?? [] }; };

/** Her yerden yeni şablon aç (Shell'deki NewTemplateHost dinler). */
export const openNewTemplate = (kind?: TemplateKind, type?: string) => document.dispatchEvent(new CustomEvent('su:new-template', { detail: { kind, type } }));

export const summary = (t: Template): string => {
  const c = t.content as PageSnap & ProjectSnap & OppSnap & IdeaSnap;
  const n = (s: PageSnap): number => s.blocks.length + (s.children ?? []).reduce((a, k) => a + n(k), 0);
  const parts: string[] = [];
  if (isRowKind(t.kind)) { const n = Object.keys((t.content as RowSnap).fields ?? {}).length; parts.push(`${n} field${n === 1 ? '' : 's'}`); }
  if (t.kind === 'page' || t.kind === 'journal') { parts.push(`${c.blocks?.length ?? 0} blocks`); if (c.children?.length) parts.push(`${c.children.length} subpages`); void n; }
  if (t.kind === 'project') { parts.push(`${c.pages?.length ?? 0} pages`); if (c.tasks?.length) parts.push(`${c.tasks.length} tasks`); }
  if (t.kind === 'opportunity') { if (c.required_docs?.length) parts.push(`${c.required_docs.length} documents`); if (c.tasks?.length) parts.push(`${c.tasks.length} tasks`); }
  if (t.kind === 'idea') parts.push(c.category ? String(c.category) : 'idea');
  return parts.join(' · ') || 'Empty';
};

// ── Şablonu gerçek editörde tasarla ───────────────────
/** Şablon içeriği geçici bir sayfada düzenlenir (ui_prefs.template_drafts: sayfa → şablon). */
export function useTemplateDrafts() {
  const ui = useProfile().data?.ui_prefs;
  const write = usePrefsWriter();
  const qc = useQueryClient();
  const drafts = ui?.template_drafts ?? {};
  const setDraft = (pageId: string, tplId: string | null) => write((u) => { const d = { ...(u.template_drafts ?? {}) }; if (tplId) d[pageId] = tplId; else delete d[pageId]; return { ...u, template_drafts: d }; });
  return {
    drafts,
    /** Şablonu geçici sayfaya açar; sayfanın id'sini döndürür. */
    async open(t: Template): Promise<string> {
      const c = t.content as PageSnap;
      const id = await insertPageTree({ ...c, title: t.name, icon: t.icon ?? c.icon ?? '📄', blocks: c.blocks ?? [] }, { project_id: null, parent_id: null });
      setDraft(id, t.id); qc.invalidateQueries({ queryKey: ['pages'] }); return id;
    },
    /** Sayfayı şablona yaz (ad ve simge de sayfadan alınır), geçici sayfayı çöpe at. */
    async finish(pageId: string, all: PageRow[], keep: boolean) {
      const tplId = drafts[pageId];
      if (tplId && keep) {
        const snap = await capturePage(pageId, all, { forTemplate: true });
        const { error } = await supabase.from('templates').update({ content: snap, name: (snap.title || 'Template').slice(0, 80), icon: snap.icon ?? null }).eq('id', tplId);
        if (error) throw error;
      }
      const ids = new Set([pageId]); let grew = true;
      while (grew) { grew = false; for (const p of all) if (p.parent_id && ids.has(p.parent_id) && !ids.has(p.id)) { ids.add(p.id); grew = true; } }
      const { error } = await supabase.from('pages').update({ deleted_at: new Date().toISOString() }).in('id', [...ids]);
      if (error) throw error;
      setDraft(pageId, null);
      qc.invalidateQueries({ queryKey: ['templates'] }); qc.invalidateQueries({ queryKey: ['pages'] });
    },
  };
}

// ── Satır şablonları (görev, kişi, eser, etkinlik) ────
export async function captureRow(kind: RowKind, id: string): Promise<RowSnap> {
  const { data, error } = await supabase.from(ROW_TABLE[kind]).select('*').eq('id', id).single();
  if (error) throw error;
  const row = data as Record<string, unknown>;
  const fields: Record<string, unknown> = {};
  for (const f of ROW_FIELDS[kind]) { const v = row[f.key]; if (v !== null && v !== undefined && v !== '') fields[f.key] = v; }
  if (kind === 'event') {
    delete fields.duration_min;
    if (!row.all_day && row.starts_at && row.ends_at) fields.duration_min = Math.max(5, Math.round((Date.parse(row.ends_at as string) - Date.parse(row.starts_at as string)) / 60000));
  }
  return { fields };
}
export const rowFields = (t: Template): Record<string, unknown> => ({ ...((t.content as RowSnap).fields ?? {}) });

/** Etkinlik şablonundan düzenleyici taslağı: bugün, sonraki tam saat, şablondaki süre. */
export function eventDraft(t: Template) {
  const f = rowFields(t); const dur = Number(f.duration_min) > 0 ? Number(f.duration_min) : 60;
  const s = new Date(); s.setMinutes(0, 0, 0); s.setHours(s.getHours() + 1);
  const { duration_min: _d, ...rest } = f; void _d;
  return { ...rest, starts_at: s.toISOString(), ends_at: new Date(s.getTime() + dur * 60000).toISOString() };
}
