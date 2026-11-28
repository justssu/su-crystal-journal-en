// Ayarlar → Şablonlar: kendi şablonların (ad, simge, açıklama, varsayılan, içerik) ve yerleşiklerin kopyası.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAllPages } from '../../lib/data';
import { groupByCategory } from '../../components/TemplateUI';
import { BookmarkPlus, Copy, LayoutTemplate, PenLine, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { ConfirmButton, Dialog, Field, useToast } from '../../components/ui';
import { BUILTIN_TEMPLATES, KIND_LABEL, KIND_ORDER, KIND_PLURAL, summary, useDefaultTemplate, isPageKind, isRowKind, KIND_ICON, openNewTemplate, ROW_FIELDS, useTemplateDrafts, useTemplateMutations, useTemplates, type DefaultKey, type IdeaSnap, type OppSnap, type PageSnap, type ProjectSnap, type Template, type TemplateKind } from '../../lib/templates';
import { IDEA_CATEGORY_LABEL } from '../../lib/types';
import type { RowSnap } from '../../lib/templates';

const WHERE: Record<TemplateKind, string> = {
  journal: 'Daily Plan → “Start from a template”. Star one to fill every new journal day automatically.',
  page: 'Everywhere you make a page: sidebar “+”, Pages → New, “From template” inside a page, and project pages. Page and journal templates can be used for each other.',
  project: 'My Projects → “From template”.',
  opportunity: 'Opportunities → New → Enter manually → “From a template”.',
  idea: 'Ideas → “From template”.',
  task: 'Tasks → “From template”.',
  contact: 'Contacts → “From template”.',
  artwork: 'Artworks → “From template”.',
  event: 'Calendar → “From template” (next to “Event”).',
};
const ICONS = ['📄', '💡', '🔍', '🎨', '🗒️', '🛠️', '🏁', '📸', '✨', '📚', '🌸', '🔮', '☀️', '📣', '🖼️', '✦'];

export function TemplateSettings() {
  const q = useTemplates();
  const def = useDefaultTemplate();
  const mut = useTemplateMutations();
  const toast = useToast();
  const [kind, setKind] = useState<TemplateKind>('journal');
  const [edit, setEdit] = useState<Template | null>(null);
  const root = useRef<HTMLElement>(null);
  useEffect(() => { if (location.hash === '#templates') root.current?.scrollIntoView({ block: 'start' }); }, []);
  const mine = (q.data ?? []).filter((t) => t.kind === kind);
  const builtin = BUILTIN_TEMPLATES.filter((t) => t.kind === kind);
  const dk: DefaultKey = kind;
  const defId = def.get(dk);
  const drafts = useTemplateDrafts();
  const nav = useNavigate();
  const pages = useAllPages();
  const copy = async (t: Template) => {
    try { await mut.save({ kind: t.kind, name: t.builtin ? t.name : `${t.name} (copy)`, icon: t.icon, description: t.description, content: t.content }); toast.ok(t.builtin ? 'Copied to your templates. Edit it freely ✦' : 'Template duplicated'); } catch (x) { toast.fail(x); }
  };
  const create = () => openNewTemplate(kind);
  async function design(t: Template) { try { const id = await drafts.open(t); nav(`/pages/${id}`); } catch (x) { toast.fail(x); } }
  void pages;
  const row = (t: Template) => (
    <li key={t.id} className="tpl-row">
      <span className="tpl-ico" aria-hidden="true">{t.icon ?? '📄'}</span>
      <span className="tpl-txt"><b>{t.name}</b><small>{t.description || summary(t)}</small><small className="tpl-sum">{summary(t)}</small></span>
      <span className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
        {kind === 'journal' && <button type="button" className={`btn btn-ghost btn-sm icon-btn${defId === t.id ? ' on' : ''}`} aria-pressed={defId === t.id} aria-label={defId === t.id ? `Unset ${t.name} as default` : `Use ${t.name} by default`} title={defId === t.id ? 'Default · click to unset' : 'Use for every new journal day'} onClick={() => def.set(dk, defId === t.id ? null : t.id)}><Star size={14} fill={defId === t.id ? 'currentColor' : 'none'} /></button>}
        <button type="button" className="btn btn-ghost btn-sm icon-btn" aria-label={t.builtin ? `Copy ${t.name} to my templates` : `Duplicate ${t.name}`} title={t.builtin ? 'Copy to my templates to edit' : 'Duplicate'} onClick={() => copy(t)}><Copy size={14} /></button>
        {!t.builtin && isPageKind(kind) && <button type="button" className="btn btn-ghost btn-sm icon-btn" aria-label={`Design ${t.name} in the editor`} title="Design the content in the editor" onClick={() => design(t)}><PenLine size={14} /></button>}
        {!t.builtin && <button type="button" className="btn btn-ghost btn-sm icon-btn" aria-label={`Edit details of ${t.name}`} title="Name, icon, category" onClick={() => setEdit(t)}><Pencil size={14} /></button>}
        {!t.builtin && <ConfirmButton className="btn btn-ghost btn-sm icon-btn" label={<Trash2 size={14} />} confirmText={`Delete “${t.name}”?`} onConfirm={() => mut.remove(t.id).then(() => { if (defId === t.id) def.set(dk, null); toast.ok('Template deleted'); }).catch(toast.fail)} />}
      </span>
    </li>
  );
  return (
    <section className="glass panel" id="templates" ref={root}>
      <div className="panel-head"><h2><LayoutTemplate size={18} style={{ verticalAlign: '-3px' }} /> Templates</h2></div>
      <p className="small muted" style={{ marginTop: 0 }}>Make a template from scratch with <b>New template</b>, or turn anything you already made into one from its <b>⋯ More → Save as template</b> menu. Journal days, pages, projects, opportunities, ideas, tasks, contacts, artworks and events each have their own. Give them any type you like.</p>
      <div className="seg" style={{ flexWrap: 'wrap' }} role="tablist" aria-label="Template type">{KIND_ORDER.map((k) => <button type="button" role="tab" aria-selected={kind === k} key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{KIND_PLURAL[k]}</button>)}</div>
      <p className="small muted tpl-where"><b>Where to use:</b> {WHERE[kind]}</p>
      {q.error && <p className="small tpl-warn">Your own templates can’t load yet. Apply migration <code>0022_templates.sql</code> once, then they appear here.</p>}
      <h3 className="tpl-h">My templates</h3>
      <div className="row" style={{ marginBottom: 6 }}><button type="button" className="btn btn-primary btn-sm" onClick={create}><Plus size={14} />New {KIND_LABEL[kind].toLowerCase()} template</button></div>
      {mine.length ? groupByCategory(mine).map(([cat, list]) => <div key={cat || '_'}>{cat && <h4 className="tpl-cat">{cat}</h4>}<ul className="tpl-list">{list.map(row)}</ul></div>) : <p className="small muted tpl-empty"><BookmarkPlus size={13} style={{ verticalAlign: '-2px' }} /> No {KIND_LABEL[kind].toLowerCase()} templates yet. Create one, copy a built-in one below, or save one from an existing {KIND_LABEL[kind].toLowerCase()}.</p>}
      <h3 className="tpl-h">Built-in</h3>
      {groupByCategory(builtin).map(([cat, list]) => <div key={cat || '_'}>{cat && <h4 className="tpl-cat">{cat}</h4>}<ul className="tpl-list">{list.map(row)}</ul></div>)}
      {edit && <EditTemplate t={edit} onClose={() => setEdit(null)} />}
    </section>
  );
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

export function EditTemplate({ t, onClose }: { t: Template; onClose: () => void }) {
  const mut = useTemplateMutations();
  const toast = useToast();
  const c = t.content as PageSnap & ProjectSnap & OppSnap & IdeaSnap;
  const [name, setName] = useState(t.name);
  const [icon, setIcon] = useState(t.icon ?? '📄');
  const [desc, setDesc] = useState(t.description ?? '');
  const [category, setCategory] = useState(t.category ?? '');
  const allCats = [...new Set((useTemplates().data ?? []).map((x) => x.category).filter(Boolean))] as string[];
  const [body, setBody] = useState(c.body ?? '');
  const [cat, setCat] = useState(c.category ?? 'art');
  const [title, setTitle] = useState(c.title ?? '');
  const [docs, setDocs] = useState((c.required_docs ?? []).join('\n'));
  const [oppTasks, setOppTasks] = useState((t.kind === 'opportunity' ? c.tasks ?? [] : []).map((x) => `${x.title}${(x as { days_before_deadline?: number }).days_before_deadline != null ? ` | ${(x as { days_before_deadline?: number }).days_before_deadline}` : ''}`).join('\n'));
  const [projTasks, setProjTasks] = useState((t.kind === 'project' ? c.tasks ?? [] : []).map((x) => x.title).join('\n'));
  const [req, setReq] = useState(c.requirements ?? '');
  const [rowF, setRowF] = useState<Record<string, unknown>>(isRowKind(t.kind) ? { ...((t.content as RowSnap).fields ?? {}) } : {});
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!name.trim()) return toast.fail(new Error('Give the template a name.'));
    setBusy(true);
    let content: Template['content'] = t.content;
    if (t.kind === 'idea') content = { ...c, body, category: cat, title: title || undefined };
    if (t.kind === 'opportunity') content = { ...c, requirements: req, required_docs: lines(docs), tasks: lines(oppTasks).map((l) => { const [ti, d] = l.split('|').map((x) => x.trim()); const n = Number(d); return { title: ti, days_before_deadline: Number.isFinite(n) && d !== '' ? Math.max(0, Math.round(n)) : 3 }; }) };
    if (t.kind === 'project') { const old = new Map((c.tasks ?? []).map((x) => [x.title, x])); content = { ...c, tasks: lines(projTasks).map((ti) => old.get(ti) ?? { title: ti }) }; }
    if (isRowKind(t.kind)) { const clean: Record<string, unknown> = {}; for (const [k, v] of Object.entries(rowF)) if (v !== '' && v !== null && v !== undefined && v !== false) clean[k] = v; content = { fields: clean }; }
    try { await mut.update(t.id, { name: name.trim(), icon, description: desc.trim() || null, category: category.trim() || null, content }); toast.ok('Template saved'); onClose(); } catch (x) { toast.fail(x); setBusy(false); }
  }
  const pageOutline = isPageKind(t.kind) ? (c.blocks ?? []).filter((b) => b.content?.text).slice(0, 12).map((b) => `${b.type.startsWith('h') ? '▸ ' : '· '}${(b.content.text ?? '').slice(0, 70)}`) : [];
  return (
    <Dialog title={`Edit template`} onClose={onClose} wide>
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="grid-2">
          <Field label="Name"><input id="te-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
          <Field label="Short description"><input id="te-desc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={140} /></Field>
        </div>
        <Field label="Category (your own word, optional)"><input id="te-cat2" className="input" list="te-cats" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={40} placeholder="e.g. Journal, Studio, Client work" /><datalist id="te-cats">{allCats.map((c) => <option key={c} value={c} />)}</datalist></Field>
        <div className="field"><span>Icon</span><div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{[...new Set([icon, ...ICONS])].map((i) => <button type="button" key={i} className={`tpl-ic${icon === i ? ' on' : ''}`} aria-pressed={icon === i} aria-label={`Icon ${i}`} onClick={() => setIcon(i)}>{i}</button>)}</div></div>
        {isRowKind(t.kind) && <>
          <p className="small muted" style={{ margin: 0 }}>Fill in only what should be pre-filled. Empty fields stay empty when you use the template.</p>
          <div className="grid-2">{ROW_FIELDS[t.kind].map((f) => {
            const v = rowF[f.key]; const set = (x: unknown) => setRowF((r) => ({ ...r, [f.key]: x }));
            const id = `te-f-${f.key}`;
            if (f.type === 'bool') return <label key={f.key} className="row small" style={{ gap: 8 }}><input id={id} type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} />{f.label}</label>;
            return <div key={f.key} style={f.type === 'area' ? { gridColumn: '1 / -1' } : undefined}><Field label={f.label}>
              {f.type === 'area' ? <textarea id={id} className="textarea" value={String(v ?? '')} onChange={(e) => set(e.target.value)} />
                : f.type === 'select' ? <select id={id} className="select" value={String(v ?? '')} onChange={(e) => set(e.target.value)}><option value="">—</option>{f.options!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                : <input id={id} className="input" inputMode={f.type === 'number' ? 'decimal' : undefined} value={String(v ?? '')} onChange={(e) => set(f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value.replace(',', '.'))) : e.target.value)} />}
            </Field></div>;
          })}</div>
        </>}
        {t.kind === 'idea' && <>
          <Field label="Idea title (optional)"><input id="te-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Details"><textarea id="te-body" className="textarea" style={{ minHeight: 140 }} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <Field label="Category"><select id="te-cat" className="select" value={cat} onChange={(e) => setCat(e.target.value)}>{Object.entries(IDEA_CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        </>}
        {t.kind === 'opportunity' && <>
          <Field label="Required documents (one per line)"><textarea id="te-docs" className="textarea" value={docs} onChange={(e) => setDocs(e.target.value)} /></Field>
          <Field label="Preparation tasks (one per line, “task | days before deadline”)"><textarea id="te-otasks" className="textarea" value={oppTasks} onChange={(e) => setOppTasks(e.target.value)} placeholder="Fill in the form | 3" /></Field>
          <Field label="Requirements note"><textarea id="te-req" className="textarea" value={req} onChange={(e) => setReq(e.target.value)} /></Field>
        </>}
        {t.kind === 'project' && <>
          <p className="small muted" style={{ margin: 0 }}>Pages: {(c.pages ?? []).map((p) => `${p.icon ?? '📄'} ${p.title}`).join(' · ') || 'none'}. To change page content, edit a project like this one and save it again (choose “Replace”).</p>
          <Field label="Starter tasks (one per line)"><textarea id="te-ptasks" className="textarea" value={projTasks} onChange={(e) => setProjTasks(e.target.value)} /></Field>
        </>}
        {isPageKind(t.kind) && <div className="small muted"><b>Content preview</b> ({summary(t)}). Use the pen button in the list to design the content in the real editor.
          <pre className="tpl-pre">{pageOutline.join('\n') || '(empty)'}</pre></div>}
        <div className="foot"><span /><div className="row"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save</button></div></div>
      </div>
    </Dialog>
  );
}

const KIND_HELP: Record<TemplateKind, string> = {
  journal: 'A journal day: prompts, to-dos, notes. Can fill new days automatically.',
  page: 'Blocks, headings, to-dos, images, subpages. Usable everywhere.',
  project: 'A project with its starter pages and tasks.',
  opportunity: 'Required documents and preparation tasks for an application.',
  idea: 'A title, category and a ready-to-fill body.',
  task: 'Priority, category, details, repeat rule.',
  contact: 'Category, organization, notes, expected reply.',
  artwork: 'Technique, dimensions, edition, status, price.',
  event: 'Type, location, duration, description.',
};

/** "Yeni şablon" penceresi: nereden açılırsa açılsın aynı. Ad, tür (kendi kelimen), neyi oluşturacağı; sonra tasarla. */
export function NewTemplateHost() {
  const [open, setOpen] = useState<{ kind?: TemplateKind; type?: string } | null>(null);
  const [edit, setEdit] = useState<Template | null>(null);
  const nav = useNavigate();
  const mut = useTemplateMutations();
  const drafts = useTemplateDrafts();
  const toast = useToast();
  const q = useTemplates();
  const [kind, setKind] = useState<TemplateKind>('page');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📄');
  const [type, setType] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent<{ kind?: TemplateKind; type?: string }>).detail ?? {}; setKind(d.kind ?? 'page'); setIcon(KIND_ICON[d.kind ?? 'page']); setName(''); setType(d.type ?? ''); setOpen(d); };
    document.addEventListener('su:new-template', h);
    return () => document.removeEventListener('su:new-template', h);
  }, []);
  const types = [...new Set((q.data ?? []).map((x) => x.category).filter(Boolean))] as string[];
  async function go() {
    if (!name.trim()) return toast.fail(new Error('Give the template a name.'));
    setBusy(true);
    try {
      const t = await mut.save({ kind, name, icon, description: null, category: type || null, content: isPageKind(kind) ? { blocks: [] } : isRowKind(kind) ? { fields: {} } : {} });
      setOpen(null);
      if (isPageKind(kind)) { const id = await drafts.open(t); nav(`/pages/${id}`); } else setEdit(t);
    } catch (x) { toast.fail(/templates/.test(String((x as Error)?.message)) ? new Error('Couldn’t save: apply migration 0022_templates.sql first.') : x); } finally { setBusy(false); }
  }
  return (
    <>
      {open && (
        <Dialog title="New template" onClose={() => setOpen(null)}>
          <form onSubmit={(e) => { e.preventDefault(); void go(); }} style={{ display: 'grid', gap: 12 }}>
            <Field label="Name"><input id="nt-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Weekly review" /></Field>
            <Field label="Type (your own word, optional)"><input id="nt-type" className="input" list="nt-types" value={type} onChange={(e) => setType(e.target.value)} maxLength={40} placeholder="e.g. Journal, Client brief, Studio" /><datalist id="nt-types">{types.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <div className="field"><span>It creates a…</span>
              <div className="nt-kinds">{KIND_ORDER.map((k) => <button type="button" key={k} className={`nt-kind${kind === k ? ' on' : ''}`} aria-pressed={kind === k} onClick={() => { setKind(k); setIcon(KIND_ICON[k]); }}><b>{KIND_ICON[k]} {KIND_LABEL[k]}</b><small>{KIND_HELP[k]}</small></button>)}</div>
            </div>
            <div className="foot"><span /><div className="row"><button type="button" className="btn btn-ghost" onClick={() => setOpen(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}><Plus size={15} />{isPageKind(kind) ? 'Create and design' : 'Create'}</button></div></div>
          </form>
        </Dialog>
      )}
      {edit && <EditTemplate t={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
