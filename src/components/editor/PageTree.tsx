// Sayfa ağacı (proje sayfaları ve proje dışı sayfalar): iç içe sayfalar, yeni sayfa / şablonlar.
import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, FilePlus2, FolderInput, ListChecks, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useProjects } from '../../lib/data';
import { BulkBar } from '../BulkActions';
import { ConfirmButton, useToast } from '../ui';
import type { PageLite } from './BlockEditor';
import { RecordMenu } from '../RecordMenu';
import { TemplatePicker } from '../TemplateUI';
import { movePages } from '../../lib/recordOps';
import { pageHref } from '../../lib/data';
import { pageSnapOf, type PageSnap } from '../../lib/templates';

export function PageTree({ pages, sel: current, onOpen, onCreate, title = 'Pages', footer }: {
  pages: PageLite[]; sel: string | null; onOpen: (id: string) => void; onCreate: (parent: string | null, title?: string, icon?: string, snap?: PageSnap) => void | Promise<void>; title?: string; footer?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [newOpen, setNewOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const projects = useProjects();
  const qc = useQueryClient();
  const toast = useToast();
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  /** Seçili sayfaları taşı: "p:<id>" başka sayfanın altına, "proj:<id>" projeye (en üst), "free" proje dışı sayfalara. */
  async function move(target: string) {
    const ids = [...sel]; if (!ids.length) return;
    try { await movePages(ids, target, pages as never); } catch (x) { return toast.fail(x); }
    qc.invalidateQueries({ queryKey: ['pages'] }); toast.ok(`${ids.length} pages moved`); setSel(new Set());
  }
  async function remove() {
    const ids = [...sel];
    const { error } = await supabase.from('pages').update({ deleted_at: new Date().toISOString() }).in('id', ids);
    if (error) return toast.fail(error);
    qc.invalidateQueries({ queryKey: ['pages'] }); toast.ok(`${ids.length} pages moved to trash`); setSel(new Set());
  }
  const children = (pid: string | null) => pages.filter((x) => x.parent_id === pid || (pid === null && x.parent_id && !pages.some((p) => p.id === x.parent_id)))
    .sort((a, b) => ((a as { position?: number }).position ?? 0) - ((b as { position?: number }).position ?? 0));
  const Tree = ({ pid, depth }: { pid: string | null; depth: number }) => (
    <>{children(pid).map((pg) => {
      const kids = children(pg.id);
      return (
        <div key={pg.id}>
          <div className={`tree-row${current === pg.id ? ' on' : ''}`} style={{ paddingLeft: 8 + depth * 14 }}>
            {selecting && <input id={`ps-${pg.id}`} type="checkbox" checked={sel.has(pg.id)} onChange={() => toggle(pg.id)} aria-label={`Select ${pg.title}`} />}
            <button type="button" className="tree-tog" onClick={() => setCollapsed((c) => { const n = new Set(c); if (n.has(pg.id)) n.delete(pg.id); else n.add(pg.id); return n; })} aria-label="Expand/collapse" style={{ visibility: kids.length ? 'visible' : 'hidden' }}>
              {collapsed.has(pg.id) ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
            </button>
            <button type="button" className="tree-title" onClick={() => onOpen(pg.id)}>{pg.icon ?? '📄'} {pg.title}</button>
            <button type="button" className="tree-add" onClick={() => onCreate(pg.id)} aria-label="Add subpage" title="Add subpage"><Plus size={13} /></button>
            <RecordMenu kind="page" id={pg.id} title={pg.title} icon={pg.icon} href={pageHref(pg, projects.data)} variant="tree" after={(e) => { if (e.href) onOpen(e.href.split('/').pop()!); }} />
          </div>
          {!collapsed.has(pg.id) && <Tree pid={pg.id} depth={depth + 1} />}
        </div>
      );
    })}</>
  );
  return (
    <aside className="glass panel pages-tree">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}><b>{title}</b><span className="row" style={{ gap: 4 }}><button type="button" className={`btn btn-sm ${selecting ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={selecting} onClick={() => { setSelecting((x) => !x); setSel(new Set()); }} title="Select pages" aria-label="Select pages"><ListChecks size={13} /></button><button type="button" className={`btn btn-sm ${newOpen ? 'btn-primary' : 'btn-glass'}`} aria-expanded={newOpen} onClick={() => setNewOpen((o) => !o)}><FilePlus2 size={13} />New</button></span></div>
      {selecting && (
        <BulkBar count={sel.size} total={pages.length} onAll={() => setSel(new Set(pages.map((p) => p.id)))} onClear={() => setSel(new Set())}>
          <label className="bulk-field"><FolderInput size={13} /><select id="pt-move" className="select" value="" disabled={!sel.size} onChange={(e) => e.target.value && void move(e.target.value)} aria-label="Move pages">
            <option value="">Move to…</option>
            <option value="top">Top level (here)</option>
            <optgroup label="Under page">{pages.filter((p) => !sel.has(p.id)).map((p) => <option key={p.id} value={`p:${p.id}`}>{p.icon} {p.title}</option>)}</optgroup>
            <optgroup label="Elsewhere"><option value="free">Pages (no project)</option>{projects.data?.map((p) => <option key={p.id} value={`proj:${p.id}`}>{p.icon ?? '✦'} {p.title}</option>)}</optgroup>
          </select></label>
          <ConfirmButton className="btn btn-ghost btn-sm" label={<><Trash2 size={13} />Delete</>} confirmText={`Trash ${sel.size} pages?`} onConfirm={remove} />
        </BulkBar>
      )}
      {newOpen && (
        <TemplatePicker kind="page" title="New page" blankLabel="Blank page" onClose={() => setNewOpen(false)}
          onBlank={() => onCreate(null)} onPick={(t) => { const sn = pageSnapOf(t); return onCreate(null, sn.title, sn.icon ?? undefined, sn); }} />
      )}
      {pages.length === 0 && <p className="small muted">No pages yet.</p>}
      <Tree pid={null} depth={0} />
      {footer}
    </aside>
  );
}
