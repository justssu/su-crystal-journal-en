// Sayfa görünümü: kapak, yol, simge, başlık, işlemler (favori, geçmiş, geri al/yinele), içindekiler,
// blok editörü, alt sayfalar ve geri bağlantılar. Proje sayfaları ve proje dışı sayfalar ortak kullanır.
import { Zaman } from '../Zaman';
import { InkPreview } from '../../su19/ink';
import { useCallback, useState, type KeyboardEvent as RKE, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, FileDown, ImagePlus, LayoutTemplate, ListTree, Plus, Printer, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { pageToMarkdown, download } from '../../lib/pageExport';
import { supabase } from '../../lib/supabase';

import { pageHref, useFiles, useProjects } from '../../lib/data';
import { useFavorites, useTrackRecent } from '../../lib/ui';
import type { Page, PageBlock } from '../../lib/types';
import { useToast } from '../ui';
import { MediaPickerDialog, Thumb } from '../Media';
import { Yildiz } from '../FavButton';
import { apiRef, BlockEditor, type PageLite } from './BlockEditor';
import { useGeriAl } from './geriAl';
import { HistoryButton } from './History';
import { Backlinks } from './Backlinks';
import { TagPicker } from '../TagPicker';
import { RecordMenu } from '../RecordMenu';
import { TemplatePicker } from '../TemplateUI';
import { pageSnapOf, useTemplateDrafts, type PageSnap } from '../../lib/templates';

const PAGE_ICONS = ['📄', '💡', '🔍', '🎨', '🗒️', '🛠️', '🏁', '📸', '✨', '📚', '🌸', '🔮'];

export function PageView({ page, pages, projectId, onOpenPage, onCreateChild, actions }: {
  page: Page; pages: PageLite[]; projectId: string | null; onOpenPage: (id: string | null) => void; onCreateChild: (snap?: PageSnap) => void; actions?: ReactNode;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const projects = useProjects();
  const files = useFiles();
  const [title, setTitle] = useState(page.title);
  const [heads, setHeads] = useState<PageBlock[]>([]);
  const [coverPick, setCoverPick] = useState(false);
  const [subTpl, setSubTpl] = useState(false);
  const drafts = useTemplateDrafts();
  const isDraft = !!drafts.drafts[page.id];
  const kids = pages.filter((x) => x.parent_id === page.id);
  const crumbs: PageLite[] = [];
  for (let c: PageLite | undefined = page; c; c = pages.find((x) => x.id === c!.parent_id)) crumbs.unshift(c);
  const cover = page.cover_file_id ? files.data?.find((f) => f.id === page.cover_file_id) : undefined;
  const ref = { kind: 'page' as const, id: page.id, label: page.title, icon: page.icon ?? '📄', href: pageHref(page, projects.data) };
  useTrackRecent(ref);
  const fav = useFavorites(), [sor, setSor] = useState(false);

  async function saveTitle() {
    if (title.trim() === page.title) return;
    const { error } = await supabase.from('pages').update({ title: title.trim() || 'Untitled page' }).eq('id', page.id);
    if (error) toast.fail(error); else qc.invalidateQueries({ queryKey: ['pages'] });
  }
  async function setPage(patch: Partial<Page>) {
    const { error } = await supabase.from('pages').update(patch).eq('id', page.id);
    if (error) toast.fail(error); else qc.invalidateQueries({ queryKey: ['pages'] });
  }

  const { onOps, step, canUndo, canRedo } = useGeriAl(page.id);
  const navTo = useNavigate();
  const allFiles = useFiles();
  async function exportMd() {
    try {
      await apiRef.get(page.id)?.flush();
      const { data, error } = await supabase.from('page_blocks').select('*').eq('page_id', page.id).order('position');
      if (error) throw error;
      const md = await pageToMarkdown(page.title, page.icon, data as PageBlock[], allFiles.data ?? [], (x) => pages.find((p) => p.id === x)?.title);
      download(`${(page.title || 'page').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)}.md`, md);
    } catch (x) { toast.fail(x); }
  }
  const onKey = (e: RKE) => {
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (!mod || (e.target as HTMLElement).id === 'pg-title' || (e.target as HTMLElement).closest('.db')) return;
    if (k === 'z') { e.preventDefault(); void step(e.shiftKey ? 'redo' : 'undo'); }
    else if (k === 'y') { e.preventDefault(); void step('redo'); }
  };
  const onText = useCallback((bl: PageBlock[]) => setHeads(bl.filter((b) => ['h1', 'h2', 'h3'].includes(b.type) && (b.content.text ?? '').trim())), []);

  return (
    <section className="glass panel page-editor" onKeyDownCapture={onKey}>
      {isDraft && (
        <div className="tpl-banner" role="status">
          <LayoutTemplate size={16} /><span><b>Designing a template.</b> Build it like any page; subpages and blocks are all kept.</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => { try { await apiRef.get(page.id)?.flush(); await drafts.finish(page.id, pages as never, true); toast.ok('Template saved ✦'); navTo('/settings#templates'); } catch (x) { toast.fail(x); } }}><Check size={13} />Save template</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { try { await drafts.finish(page.id, pages as never, false); navTo('/settings#templates'); } catch (x) { toast.fail(x); } }}><X size={13} />Discard changes</button>
        </div>
      )}
      {cover && (
        <div className="pg-cover">
          <Thumb file={cover} />
          <div className="pg-cover-acts">
            <button type="button" className="btn btn-glass btn-sm" onClick={() => setCoverPick(true)}><ImagePlus size={13} />Change cover</button>
            <button type="button" className="btn btn-glass btn-sm" onClick={() => setPage({ cover_file_id: null })}><X size={13} />Remove</button>
          </div>
        </div>
      )}
      <div className="small muted row" style={{ gap: 4 }}>
        {crumbs.map((c, i) => <span key={c.id}>{i > 0 && ' / '}<button type="button" className="crumb" onClick={() => onOpenPage(c.id)}>{c.icon} {c.title}</button></span>)}
      </div>
      <div className="row" style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
        <select id="pg-icon" className="icon-pick" value={page.icon ?? '📄'} onChange={(e) => setPage({ icon: e.target.value })} aria-label="Page icon">
          {[...new Set([page.icon ?? '📄', ...PAGE_ICONS])].map((i) => <option key={i}>{i}</option>)}
        </select>
        <input id="pg-title" className="page-title" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== 'ArrowDown') return; e.preventDefault(); const k = e.currentTarget.closest('.page-editor'); (k?.querySelector<HTMLElement>('.kag [contenteditable="true"]') ?? k?.querySelector<HTMLElement>('.devam'))?.[k?.querySelector('.kag [contenteditable="true"]') ? 'focus' : 'click'](); }} aria-label="Page title" />
      </div>
      <div className="row small muted pg-acts">
        <span>Last edited: <Zaman at={page.updated_at} /></span>
        <Yildiz on={fav.isFav(page.id)} onClick={() => fav.toggle(ref)} ad={fav.isFav(page.id) ? 'Remove from favorites' : 'Add to favorites'} />
        <HistoryButton pageId={page.id} />
        {actions}
        <RecordMenu kind="page" id={page.id} title={page.title} icon={page.icon} href={ref.href} after={(e) => { if (e.type === 'duplicated' && e.href) navTo(e.href); }} yildizsiz ek={[
          ...(cover ? [] : [[ImagePlus, 'Add a cover', () => setCoverPick(true)] as const]),
          [Printer, 'Print or save as PDF', () => { void apiRef.get(page.id)?.flush(); navTo(`/print/page/${page.id}`); }], [FileDown, 'Download as text (.md)', () => void exportMd()], [Trash2, 'Delete page', () => setSor(true)],
        ]} />
        {sor && <span className="confirm">Move the page and its subpages to trash?<button type="button" className="btn btn-danger btn-sm" onClick={async () => { const { error } = await supabase.from('pages').update({ deleted_at: new Date().toISOString() }).eq('id', page.id); if (error) toast.fail(error); else { qc.invalidateQueries({ queryKey: ['pages'] }); onOpenPage(page.parent_id); } }}><Trash2 size={13} />Yes</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setSor(false)}>Cancel</button></span>}
      </div>
      <TagPicker type="page" id={page.id} />
      {heads.length >= 2 && (
        <details className="toc" open>
          <summary><ListTree size={14} /> Contents</summary>
          <nav aria-label="Page contents">
            {heads.map((h) => <button type="button" key={h.id} className={`toc-${h.type}`} onClick={() => document.getElementById(`blk-${h.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{(h.content.text ?? '').replace(/\[\[page:[^|]+\|([^\]]*)\]\]/g, '$1').replace(/[*`]/g, '')}</button>)}
          </nav>
        </details>
      )}
      <InkPreview pageId={page.id} />
      <BlockEditor key={page.id} pageId={page.id} projectId={projectId} pages={pages} onOpenPage={onOpenPage} onOps={onOps} onText={onText} geri={{ step, canUndo, canRedo }} />
      <div style={{ marginTop: 20 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><b className="small">Subpages</b><span className="row" style={{ gap: 6 }}><button type="button" className="btn btn-ghost btn-sm" onClick={() => setSubTpl(true)}><LayoutTemplate size={13} />From template</button><button type="button" className="btn btn-glass btn-sm" onClick={() => onCreateChild()}><Plus size={13} />Subpage</button></span></div>
        <div className="row" style={{ marginTop: 6 }}>{kids.map((k) => <button type="button" key={k.id} className="chip" style={{ cursor: 'pointer', padding: '6px 12px' }} onClick={() => onOpenPage(k.id)}>{k.icon} {k.title}</button>)}{!kids.length && <span className="small muted">None</span>}</div>
      </div>
      <Backlinks pageId={page.id} />
      {subTpl && <TemplatePicker kind="page" title="New subpage" blankLabel="Blank subpage" onClose={() => setSubTpl(false)} onBlank={() => onCreateChild()} onPick={(t) => onCreateChild(pageSnapOf(t))} />}
      {coverPick && <MediaPickerDialog mode="gallery" visualOnly multiple={false} onClose={() => setCoverPick(false)} onPick={(fs) => { setCoverPick(false); if (fs[0]) void setPage({ cover_file_id: fs[0].id }); }} />}
    </section>
  );
}
