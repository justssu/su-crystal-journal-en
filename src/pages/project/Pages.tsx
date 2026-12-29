// Proje sayfaları: sınırsız iç içe sayfa, ortak akıllı blok editörü.
import { useQueryClient } from '@tanstack/react-query';
import { usePages } from '../../lib/data';
import { supabase } from '../../lib/supabase';
import type { Project } from '../../lib/types';
import { Empty, useToast } from '../../components/ui';
import { PageView } from '../../components/editor/PageView';
import { PageTree } from '../../components/editor/PageTree';
import { LinkButton } from './Links';
import { insertPageTree, type PageSnap } from '../../lib/templates';

export function PagesTab({ p, initialPage, onOpenPage }: { p: Project; initialPage?: string; onOpenPage: (id: string | null) => void }) {
  const pages = usePages(p.id);
  const qc = useQueryClient();
  const toast = useToast();
  const sel = initialPage && pages.data?.some((x) => x.id === initialPage) ? initialPage : null;
  async function create(parent: string | null, title = 'Untitled page', icon = '📄', snap?: PageSnap) {
    try {
      const siblings = (pages.data ?? []).filter((x) => x.parent_id === parent);
      const position = Math.max(0, ...siblings.map((x) => x.position ?? 0)) + 1;
      let id: string;
      if (snap) id = await insertPageTree({ ...snap, title, icon }, { project_id: p.id, parent_id: parent, position });
      else { const { data, error } = await supabase.from('pages').insert({ project_id: p.id, parent_id: parent, title, icon, position }).select().single(); if (error) throw error; id = data.id; }
      qc.invalidateQueries({ queryKey: ['pages'] });
      onOpenPage(id);
    } catch (x) { toast.fail(x); }
  }
  return (
    <div className="pages-layout">
      <PageTree pages={pages.data ?? []} sel={sel} onOpen={onOpenPage} onCreate={create} />
      {sel ? <PageView key={sel} page={pages.data!.find((x) => x.id === sel)!} pages={pages.data ?? []} projectId={p.id} onOpenPage={onOpenPage} onCreateChild={(snap) => create(sel, snap?.title, snap?.icon ?? undefined, snap)} actions={<LinkButton fromType="page" fromId={sel} excludeProject={p.id} />} />
        : <section className="glass panel"><Empty title="Select a page">Ideas, research, designs, meeting notes… You can open as many subpages as you like inside each page.</Empty></section>}
    </div>
  );
}
