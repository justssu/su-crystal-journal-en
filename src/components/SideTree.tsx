// Kenar çubuğu sayfa ağacı: serbest sayfalar + projelerin sayfaları, iç içe; her satırda ekle (+) ve "⋯ More" menüsü.
// Açık/kapalı durumu profiles.ui_prefs.tree_open içinde tutulur (cihazlar arasında eşitlenir).
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, FilePlus2, FolderTree, Plus } from 'lucide-react';
import { pageHref, useAllPages, useProfile, useProjects } from '../lib/data';
import { supabase } from '../lib/supabase';
import { usePrefsWriter } from '../lib/ui';
import { insertPageTree, openNewTemplate, pageSnapOf, useTemplates, type PageSnap } from '../lib/templates';
import { useToast } from './ui';
import { RecordMenu } from './RecordMenu';
import { TemplatePicker } from './TemplateUI';
import type { Page } from '../lib/types';

type Row = Pick<Page, 'id' | 'title' | 'icon' | 'parent_id' | 'project_id' | 'position'> & { journal_day?: string | null };

export function SideTree({ onNavigate, compact }: { onNavigate?: () => void; compact?: boolean }) {
  const pages = useAllPages();
  const projects = useProjects();
  const profile = useProfile();
  const write = usePrefsWriter();
  const loc = useLocation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const myTpls = useTemplates().data ?? [];
  const [picker, setPicker] = useState<{ project_id: string | null; parent_id: string | null } | null>(null);
  const openPrefs = profile.data?.ui_prefs?.tree_open ?? {};
  const list = useMemo(() => (pages.data ?? []).filter((p) => !p.journal_day) as Row[], [pages.data]);
  const byId = useMemo(() => new Map(list.map((p) => [p.id, p])), [list]);
  const kids = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const p of list) { const k = p.parent_id && byId.has(p.parent_id) ? p.parent_id : p.project_id ? `proj:${p.project_id}` : 'free'; m.set(k, [...(m.get(k) ?? []), p]); }
    for (const a of m.values()) a.sort((x, y) => (x.position ?? 0) - (y.position ?? 0));
    return m;
  }, [list, byId]);
  // Şu an açık sayfanın üst zinciri otomatik açılır
  const curId = useMemo(() => { const m = loc.pathname.match(/\/(?:pages|projects\/[^/]+\/pages)\/([0-9a-f-]{36})/); return m?.[1] ?? null; }, [loc.pathname]);
  const chain = useMemo(() => { const s = new Set<string>(); for (let c = curId ? byId.get(curId) : undefined; c; c = c.parent_id ? byId.get(c.parent_id) : undefined) { if (c.parent_id) s.add(c.parent_id); if (c.project_id && !c.parent_id) s.add(`proj:${c.project_id}`); } if (curId && byId.get(curId)?.project_id) s.add(`proj:${byId.get(curId)!.project_id}`); return s; }, [curId, byId]);
  const isOpen = (k: string) => openPrefs[k] ?? (k === 'sec:pages' || chain.has(k));
  const toggle = (k: string) => write((u) => ({ ...u, tree_open: { ...(u.tree_open ?? {}), [k]: !isOpen(k) } }));

  async function create(at: { project_id: string | null; parent_id: string | null }, snap?: PageSnap) {
    try {
      const siblings = list.filter((p) => p.parent_id === at.parent_id && p.project_id === at.project_id);
      const position = Math.max(0, ...siblings.map((s) => s.position ?? 0)) + 1;
      let id: string;
      if (snap) id = await insertPageTree(snap, { ...at, position });
      else { const { data, error } = await supabase.from('pages').insert({ ...at, title: 'Untitled page', icon: '📄', position }).select('id').single(); if (error) throw error; id = data.id; }
      qc.invalidateQueries({ queryKey: ['pages'] });
      if (at.parent_id) write((u) => ({ ...u, tree_open: { ...(u.tree_open ?? {}), [at.parent_id!]: true } }));
      onNavigate?.(); nav(pageHref({ id, project_id: at.project_id }, projects.data));
    } catch (x) { toast.fail(x); }
  }

  const node = (p: Row, depth: number): JSX.Element => {
    const sub = kids.get(p.id) ?? [];
    const k = p.id, open = isOpen(k), href = pageHref(p, projects.data), on = curId === p.id;
    return (
      <div key={p.id} role="treeitem" aria-expanded={sub.length ? open : undefined} aria-selected={on}>
        <div className={`st-row${on ? ' on' : ''}`} style={{ paddingLeft: 4 + depth * 12 }}>
          <button type="button" className="st-tog" onClick={() => toggle(k)} aria-label={open ? `Collapse ${p.title}` : `Expand ${p.title}`} style={{ visibility: sub.length ? 'visible' : 'hidden' }}>{open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}</button>
          <Link to={href} className="st-link" title={p.title} onClick={onNavigate}><span className="st-i">{p.icon ?? '📄'}</span><span className="st-t">{p.title || 'Untitled'}</span></Link>
          <span className="st-acts">
            <button type="button" className="tree-add" aria-label={`Add subpage to ${p.title}`} title="Add subpage" onClick={() => void create({ project_id: p.project_id, parent_id: p.id })}><Plus size={13} /></button>
            <RecordMenu kind="page" id={p.id} title={p.title} icon={p.icon} href={href} variant="tree" after={(e) => { if (e.type === 'duplicated' && e.href) { onNavigate?.(); nav(e.href); } if (e.type === 'moved' && e.href) { onNavigate?.(); nav(e.href); } }} />
          </span>
        </div>
        {open && sub.length > 0 && <div role="group">{sub.map((c) => node(c, depth + 1))}</div>}
      </div>
    );
  };

  const free = kids.get('free') ?? [];
  const projs = (projects.data ?? []).filter((pr) => (kids.get(`proj:${pr.id}`) ?? []).length > 0);
  const header = (k: string, label: string, add?: () => void, addLabel?: string) => (
    <div className="st-sec">
      <button type="button" className="st-sec-t" aria-expanded={isOpen(k)} onClick={() => toggle(k)}>{isOpen(k) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}<span>{label}</span></button>
      {add && <button type="button" className="tree-add" onClick={add} aria-label={addLabel} title={addLabel}><FilePlus2 size={13} /></button>}
    </div>
  );
  if (pages.isLoading && !list.length) return null;
  return (
    <div className={`sidetree${compact ? ' compact' : ''}`} role="tree" aria-label="Page tree">
      <span className="cr-cap"><FolderTree size={11} /> Pages</span>
      {header('sec:pages', 'My pages', () => setPicker({ project_id: null, parent_id: null }), 'New page')}
      {isOpen('sec:pages') && (free.length ? free.map((p) => node(p, 0)) : <p className="small muted st-empty">No pages yet. Use the button above to start one.</p>)}
      {projs.length > 0 && <>
        {header('sec:projects', 'In projects')}
        {isOpen('sec:projects') && projs.map((pr) => (
          <div key={pr.id} role="treeitem" aria-expanded={isOpen(`proj:${pr.id}`)}>
            <div className="st-row st-proj" style={{ paddingLeft: 4 }}>
              <button type="button" className="st-tog" onClick={() => toggle(`proj:${pr.id}`)} aria-label={isOpen(`proj:${pr.id}`) ? `Collapse ${pr.title}` : `Expand ${pr.title}`}>{isOpen(`proj:${pr.id}`) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}</button>
              <Link to={`/projects/${pr.slug}/pages`} className="st-link" title={pr.title} onClick={onNavigate}><span className="st-i">{pr.icon ?? '✦'}</span><span className="st-t">{pr.title}</span></Link>
              <span className="st-acts"><button type="button" className="tree-add" aria-label={`Add page to ${pr.title}`} title="Add page" onClick={() => setPicker({ project_id: pr.id, parent_id: null })}><Plus size={13} /></button></span>
            </div>
            {isOpen(`proj:${pr.id}`) && <div role="group">{(kids.get(`proj:${pr.id}`) ?? []).map((p) => node(p, 1))}</div>}
          </div>
        ))}
      </>}
      {header('sec:templates', 'Templates', () => openNewTemplate(), 'New template')}
      {isOpen('sec:templates') && (myTpls.length ? myTpls.filter((t) => t.kind === 'page').map((t) => (
        <div key={t.id} className="st-row" style={{ paddingLeft: 22 }}>
          <button type="button" className="st-link st-btn" title={`New page from “${t.name}”`} onClick={() => void create({ project_id: null, parent_id: null }, pageSnapOf(t))}><span className="st-i">{t.icon ?? '📄'}</span><span className="st-t">{t.name}</span></button>
        </div>)) : <p className="small muted st-empty">Make your own with the button above.</p>)}
      {picker && <TemplatePicker kind="page" title="New page" blankLabel="Blank page" onClose={() => setPicker(null)}
        onBlank={() => create(picker)} onPick={(t) => create(picker, pageSnapOf(t))} />}
    </div>
  );
}
