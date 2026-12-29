// Sayfalar: projeye bağlı olmayan serbest sayfalar (sayfa ağacı + aynı akıllı editör).
import { TurnRegion } from '../crystal/TurnRegion';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FilePlus2 } from 'lucide-react';
import { PageHead } from '../components/Shell';
import { Empty, useToast } from '../components/ui';
import { PageView } from '../components/editor/PageView';
import { PageTree } from '../components/editor/PageTree';
import { pageHref, useAllPages, useProjects } from '../lib/data';
import { supabase } from '../lib/supabase';
import type { Page } from '../lib/types';
import { insertPageTree, type PageSnap } from '../lib/templates';

function useLoosePages() {
  return useQuery({ queryKey: ['pages', 'loose'], queryFn: async () => {
    const { data, error } = await supabase.from('pages').select('*').is('project_id', null).is('journal_day', null).is('deleted_at', null).order('position');
    if (error) throw error; return data as Page[];
  } });
}

export default function PagesPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const pages = useLoosePages();
  const all = useAllPages();
  const projects = useProjects();
  const list = pages.data ?? [];
  const sel = id && list.some((x) => x.id === id) ? id : null;
  const open = (pid: string | null) => {
    if (!pid) return nav('/pages');
    const loose = list.find((x) => x.id === pid);
    nav(loose ? `/pages/${pid}` : pageHref(all.data?.find((x) => x.id === pid), projects.data));
  };
  async function create(parent: string | null, title = 'Untitled page', icon = '📄', snap?: PageSnap) {
    try {
      const siblings = list.filter((x) => x.parent_id === parent);
      const position = Math.max(0, ...siblings.map((x) => x.position ?? 0)) + 1;
      let id: string;
      if (snap) id = await insertPageTree({ ...snap, title, icon }, { project_id: null, parent_id: parent, position });
      else { const { data, error } = await supabase.from('pages').insert({ project_id: null, parent_id: parent, title, icon, position }).select().single(); if (error) throw error; id = data.id; }
      qc.invalidateQueries({ queryKey: ['pages'] });
      nav(`/pages/${id}`);
    } catch (x) { toast.fail(x); }
  }
  return (
    <>
      <PageHead title="Pages">
        <button type="button" className="btn btn-primary" onClick={() => create(null)}><FilePlus2 size={15} />New page</button>
      </PageHead>
      <div className="pages-layout">
        <PageTree pages={list} sel={sel} onOpen={(pid) => nav(`/pages/${pid}`)} onCreate={create} title="My pages" />
<TurnRegion scope="/pages">
        {sel ? <PageView key={sel} page={list.find((x) => x.id === sel)!} pages={all.data ?? list} projectId={null} onOpenPage={open} onCreateChild={(snap) => create(sel, snap?.title, snap?.icon ?? undefined, snap)} />
          : <section className="glass panel"><Empty title="Free pages">Notes, lists, plans that don’t belong to a project. Type “/” in a page to add headings, lists, images, tasks…</Empty></section>}
        </TurnRegion>
      </div>
    </>
  );
}
