// "⋯ More" menüsü: bağlantıyı kopyala, kopya oluştur, taşı, favori, şablon olarak kaydet.
// Sayfa, proje, fırsat, fikir, görev, kişi ve eser için ortak. Menü gövdeye taşınır (kenar çubuğunda kırpılmaz).
import { eni, boyu } from '../lib/ekran';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, Copy, CopyPlus, FolderInput, Link2, MoreHorizontal, Star } from 'lucide-react';
import { Dialog, Field, useToast } from './ui';
import { SaveTemplateDialog } from './TemplateUI';
import { pageHref, useAllPages, useProjects } from '../lib/data';
import { useFavorites, type NavRef } from '../lib/ui';
import { copyLink, duplicateOpportunity, duplicatePage, duplicateProject, duplicateRow, movePages, moveToProject, refreshAll, type RecordKind } from '../lib/recordOps';
import { captureIdea, captureOpportunity, capturePage, captureProject, captureRow, isRowKind, type Snap, type TemplateKind } from '../lib/templates';

const LABEL: Record<RecordKind, string> = { event: 'event', page: 'page', project: 'project', opportunity: 'opportunity', idea: 'idea', task: 'task', contact: 'contact', artwork: 'artwork' };
const FAV_KIND: Partial<Record<RecordKind, NavRef['kind']>> = { page: 'page', project: 'project', opportunity: 'opportunity', contact: 'contact', artwork: 'artwork' };

export function RecordMenu({ kind, id, title, icon, href, variant = 'btn', after, className, ek, yildizsiz }: {
  /** more lines of the place where it stands */ ek?: (readonly [typeof Copy, string, () => void])[]; /** a star stands beside it already */ yildizsiz?: boolean;
  kind: RecordKind; id: string; title: string; icon?: string | null; href?: string; variant?: 'btn' | 'icon' | 'tree'; className?: string;
  /** Menüden sonra: 'duplicated' yeni kaydın adresiyle, 'moved' taşındıktan sonra. */
  after?: (e: { type: 'duplicated' | 'moved'; href?: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const [dlg, setDlg] = useState<'move' | 'template' | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const pages = useAllPages();
  const projects = useProjects();
  const fav = useFavorites();
  const favKind = FAV_KIND[kind];
  const ref: NavRef | null = favKind && href ? { kind: favKind, id, label: title, icon: icon ?? undefined, href } : null;
  const pageList = pages.data ?? [];

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const w = 230, h = 220 + (ek?.length ?? 0) * 42;
    const x = Math.max(8, Math.min(eni() - w - 8, r.right - w));
    const up = r.bottom + h > boyu() && r.top > h;
    setPos({ x, y: up ? r.top - 4 : r.bottom + 4, up });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { const t = e.target as Node; if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus(); } };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', away); window.addEventListener('keydown', key, true);
    window.addEventListener('resize', close); document.addEventListener('scroll', close, true);
    pop.current?.querySelector<HTMLElement>('button')?.focus();
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', key, true); window.removeEventListener('resize', close); document.removeEventListener('scroll', close, true); };
  }, [open]);

  async function onCopyLink() { setOpen(false); try { await copyLink(href!); toast.ok('Link copied'); } catch (x) { toast.fail(x); } }
  async function onDuplicate() {
    setOpen(false);
    try {
      let to: string | undefined; let msg = `${LABEL[kind][0].toUpperCase()}${LABEL[kind].slice(1)} duplicated`;
      if (kind === 'page') { const nid = await duplicatePage(id, pageList); const src = pageList.find((x) => x.id === id); to = pageHref({ id: nid, project_id: src?.project_id ?? null }, projects.data); }
      else if (kind === 'project') { const p = projects.data?.find((x) => x.id === id); if (!p) throw new Error('Project not found.'); const np = await duplicateProject(p, pageList); to = `/projects/${np.slug}`; msg = 'Project duplicated with its pages and open tasks'; }
      else if (kind === 'opportunity') { const nid = await duplicateOpportunity(id); to = `/opportunities/${nid}`; }
      else await duplicateRow(kind === 'idea' ? 'ideas' : kind === 'task' ? 'tasks' : kind === 'contact' ? 'contacts' : kind === 'event' ? 'events' : 'artworks', id);
      refreshAll(qc); toast.ok(msg);
      after?.({ type: 'duplicated', href: to });
      if (to && !after) nav(to);
    } catch (x) { toast.fail(x); }
  }
  const isJournal = !!pageList.find((x) => x.id === id)?.journal_day;
  const tplKinds: TemplateKind[] | null = kind === 'page' ? (isJournal ? ['journal', 'page'] : ['page', 'journal']) : kind === 'project' || kind === 'opportunity' || kind === 'idea' || kind === 'task' || kind === 'contact' || kind === 'artwork' || kind === 'event' ? [kind] : null;
  async function capture(k: TemplateKind): Promise<Snap> {
    if (k === 'page' || k === 'journal') return capturePage(id, pageList, { forTemplate: true });
    if (isRowKind(k)) return captureRow(k, id);
    if (k === 'project') { const p = projects.data?.find((x) => x.id === id); if (!p) throw new Error('Project not found.'); return captureProject(p, pageList, { forTemplate: true }); }
    if (k === 'opportunity') return captureOpportunity(id);
    return captureIdea(id);
  }

  const item = (Icon: typeof Copy, label: string, onClick: () => void, on?: boolean): ReactNode => (
    <button type="button" role="menuitem" className="rec-item" onClick={onClick}><Icon size={15} fill={on ? 'currentColor' : 'none'} /><span>{label}</span></button>
  );
  return (
    <>
      <button ref={btn} type="button" className={className ?? (variant === 'btn' ? 'btn btn-ghost btn-sm' : variant === 'tree' ? 'tree-add' : 'btn btn-ghost btn-sm icon-btn')} aria-haspopup="menu" aria-expanded={open}
        aria-label={`More actions for ${title}`} title="More actions" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
        <MoreHorizontal size={variant === 'tree' ? 13 : 14} />{variant === 'btn' && 'More'}
      </button>
      {open && pos && createPortal(
        <div ref={pop} className="rec-menu" role="menu" onClick={(e) => e.stopPropagation()} aria-label={`Actions for ${title}`} style={{ left: pos.x, top: pos.y, transform: pos.up ? 'translateY(-100%)' : undefined }}>
          {href && item(Link2, 'Copy link', onCopyLink)}
          {item(CopyPlus, 'Duplicate', onDuplicate)}
          {(kind === 'task' || kind === 'idea' || (kind === 'page' && !pageList.find((x) => x.id === id)?.journal_day)) && item(FolderInput, 'Move to…', () => { setOpen(false); setDlg('move'); })}
          {ref && !yildizsiz && item(Star, fav.isFav(id) ? 'Remove from favorites' : 'Add to favorites', () => { setOpen(false); fav.toggle(ref); }, fav.isFav(id))}
          {tplKinds && item(BookmarkPlus, 'Save as template…', () => { setOpen(false); setDlg('template'); })}
          {ek?.map(([I, l, f]) => <Fragment key={l}>{item(I, l, () => { setOpen(false); f(); })}</Fragment>)}
        </div>, document.body)}
      <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {dlg === 'move' && <MoveDialog kind={kind} id={id} title={title} onClose={() => setDlg(null)} onMoved={(h) => { refreshAll(qc); toast.ok('Moved'); after?.({ type: 'moved', href: h }); }} />}
      {dlg === 'template' && tplKinds && <SaveTemplateDialog kinds={tplKinds} name={title} icon={icon} capture={capture} onClose={() => setDlg(null)} />}
      </span>
    </>
  );
}

function MoveDialog({ kind, id, title, onClose, onMoved }: { kind: RecordKind; id: string; title: string; onClose: () => void; onMoved: (href?: string) => void }) {
  const pages = useAllPages().data ?? [];
  const projects = useProjects();
  const toast = useToast();
  const cur = kind === 'page' ? pages.find((x) => x.id === id) : undefined;
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  // sayfa: kendisi ve alt sayfaları hedef olamaz
  const blocked = new Set([id]);
  if (kind === 'page') { let grew = true; while (grew) { grew = false; for (const p of pages) if (p.parent_id && blocked.has(p.parent_id) && !blocked.has(p.id)) { blocked.add(p.id); grew = true; } } }
  const candidates = pages.filter((p) => !blocked.has(p.id) && !p.journal_day);
  async function go() {
    if (!target) return;
    setBusy(true);
    try {
      if (kind === 'page') {
        await movePages([id], target, pages);
        const tp = target.startsWith('p:') ? pages.find((p) => p.id === target.slice(2))?.project_id ?? null : target.startsWith('proj:') ? target.slice(5) : null;
        onMoved(pageHref({ id, project_id: tp }, projects.data));
      } else { await moveToProject(kind === 'task' ? 'tasks' : 'ideas', id, target === 'none' ? null : target.slice(5)); onMoved(); }
      onClose();
    } catch (x) { toast.fail(x); setBusy(false); }
  }
  return (
    <Dialog title={`Move “${title}”`} onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        <Field label={kind === 'page' ? 'Move to' : 'Project'}>
          <select id="mv-target" className="select" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose a place…</option>
            {kind === 'page' ? <>
              {cur && (cur.parent_id || cur.project_id) && <option value="free">Pages (top level, no project)</option>}
              <optgroup label="Inside a page">{candidates.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.icon ?? '📄'} {p.title || 'Untitled'}{p.project_id ? ` · ${projects.data?.find((x) => x.id === p.project_id)?.title ?? 'project'}` : ''}</option>)}</optgroup>
              <optgroup label="Top level of a project">{projects.data?.map((p) => <option key={p.id} value={`proj:${p.id}`}>{p.icon ?? '✦'} {p.title}</option>)}</optgroup>
            </> : <>
              <option value="none">No project</option>
              {projects.data?.map((p) => <option key={p.id} value={`proj:${p.id}`}>{p.icon ?? '✦'} {p.title}</option>)}
            </>}
          </select>
        </Field>
        {kind === 'page' && <p className="small muted" style={{ margin: 0 }}>Subpages move with the page.</p>}
        <div className="foot"><span /><div className="row"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={!target || busy} onClick={go}><FolderInput size={15} />Move</button></div></div>
      </div>
    </Dialog>
  );
}
