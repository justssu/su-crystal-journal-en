// Ortak medya bileşenleri: küçük görsel, proje seçici (yeni proje oluşturma dahil), galeriden/projeden seçme penceresi,
// "Cihazdan / Choose from gallery / Choose from project" düğme üçlüsü ve toplu işlem çubuğu.
import { Zaman } from './Zaman';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, FileText, Film, Gem, FolderInput, FolderPlus, FolderSearch, FolderX, Images, Laptop, Music, Plus, Trash2, X } from 'lucide-react';
import { ConfirmButton, Dialog, Empty, useToast } from './ui';
import { addManyToGallery, createQuickProject, moveFiles, removeFromProject, softDeleteFiles, uploadFile, useFileLinks, useFiles, useProjects, useSignedUrl } from '../lib/data';
import { artKey, eserDosya, useNfts } from '../lib/nft';
import type { FileRec, Project } from '../lib/types';

export const kindOf = (m: string) => (m.startsWith('image/') ? 'image' : m.startsWith('video/') ? 'video' : m.startsWith('audio/') ? 'audio' : 'doc');
const isVisual = (f: FileRec) => f.mime.startsWith('image/') || f.mime.startsWith('video/');

export function Thumb({ file, fit = 'cover' }: { file: FileRec; fit?: 'cover' | 'contain' }) {
  const u = useSignedUrl(file.storage_path);
  const k = kindOf(file.mime);
  if (k === 'image' && u.data) return <img src={u.data} alt={file.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: fit, display: 'block' }} />;
  if (k === 'video' && u.data) return <video src={u.data} muted playsInline preload="metadata" style={{ width: '100%', height: '100%', objectFit: fit, display: 'block' }} />;
  const Icon = k === 'audio' ? Music : k === 'video' ? Film : FileText;
  return <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--rose-500)' }}><Icon size={30} /></div>;
}

/** Seçilebilir ızgara öğesi (onay işaretli). */
export function SelectTile({ file, selected, onToggle, caption }: { file: FileRec; selected: boolean; onToggle: () => void; caption?: string }) {
  return (
    <figure className={`pgal-item${selected ? ' sel' : ''}`} onClick={onToggle} style={{ touchAction: 'auto' }} role="checkbox" aria-checked={selected} aria-label={caption || file.title} tabIndex={0}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(); } }}>
      <div className="pgal-img"><Thumb file={file} /></div>
      <span className="pgal-check">{selected && <Check size={14} />}</span>
      <figcaption><span>{caption || file.title}</span><Zaman at={file.created_at} /></figcaption>
    </figure>
  );
}

// ── Project seçici (yeni proje oluşturabilir) ────────────
export function ProjectPickDialog({ title, exclude = [], only, allowCreate = true, onPick, onClose }: {
  title: string; exclude?: string[]; only?: string[]; allowCreate?: boolean; onPick: (p: Project) => void | Promise<void>; onClose: () => void;
}) {
  const projects = useProjects();
  const qc = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const list = (projects.data ?? []).filter((p) => !exclude.includes(p.id) && (!only || only.includes(p.id)));
  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try { const p = await createQuickProject(name); await qc.invalidateQueries({ queryKey: ['projects'] }); toast.ok(`Project “${p.title}” created`); await onPick(p); }
    catch (x) { toast.fail(x); } finally { setBusy(false); }
  }
  async function choose(p: Project) { setBusy(true); try { await onPick(p); } finally { setBusy(false); } }
  return (
    <Dialog title={title} onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        {allowCreate && (
          <form className="row" onSubmit={create}>
            <input id="pp-new" className="input" style={{ flex: 1, width: 'auto' }} placeholder="New project name…" value={name} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !name.trim()}><Plus size={14} />Create new project</button>
          </form>
        )}
        <div className="pick-list">
          {list.map((p) => <button type="button" key={p.id} className="task-row" disabled={busy} style={{ border: '1px solid var(--glass-edge)' }} onClick={() => choose(p)}><b>{p.icon ?? '✦'} {p.title}</b></button>)}
          {!list.length && <p className="small muted">{allowCreate ? 'No suitable projects; you can create a new one above.' : 'No suitable projects.'}</p>}
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Cancel</button></div>
      </div>
    </Dialog>
  );
}

// ── Galeriden / projeden medya seçme penceresi ─────────
type Kaynak = 'gallery' | 'collection' | 'project';
export function MediaPickerDialog({ mode: ilk, visualOnly, multiple = true, accept, onFiles, onPick, onClose }: {
  mode: Kaynak; visualOnly?: boolean; multiple?: boolean; accept?: string; /** with it files from the device can be taken here too */ onFiles?: (files: File[]) => void | Promise<void>; onPick: (files: FileRec[]) => void | Promise<void>; onClose: () => void;
}) {
  const files = useFiles();
  const links = useFileLinks();
  const projects = useProjects();
  const nfts = useNfts().data, toast = useToast(), cihaz = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Kaynak>(ilk), [kol, setKol] = useState(''), [kac, setKac] = useState(60);
  const [proj, setProj] = useState('');
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const projectId = proj || projects.data?.[0]?.id || '';

  const pool = useMemo(() => {
    let list = (files.data ?? []).filter((f) => !visualOnly || isVisual(f));
    if (mode === 'project') {
      const ids = new Set((links.data ?? []).filter((l) => l.entity_type === 'project' && l.entity_id === projectId).map((l) => l.file_id));
      list = list.filter((f) => ids.has(f.id));
    }
    if (kind) list = list.filter((f) => kindOf(f.mime) === kind);
    if (q.trim()) list = list.filter((f) => f.title.toLocaleLowerCase('en').includes(q.trim().toLocaleLowerCase('en')));
    return list;
  }, [files.data, links.data, mode, projectId, kind, q, visualOnly]);

  const eserler = useMemo(() => (mode === 'collection' ? (nfts?.items ?? []).filter((n) => n.thumb && (!kol || n.c === kol) && (!q.trim() || n.name.toLocaleLowerCase('en').includes(q.trim().toLocaleLowerCase('en')))) : []), [mode, nfts, kol, q]);
  const gec = (m: Kaynak) => { setMode(m); setSel([]); setKac(60); };
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  async function done(ids: string[]) {
    if (!ids.length) return; setBusy(true);
    try {
      // a work of a collection is copied into the gallery once, then it is a picture like the others
      const recs = mode === 'collection' ? await Promise.all(eserler.filter((n) => ids.includes(artKey(n))).map(async (n) => (await uploadFile(await eserDosya(n), n.name)).rec)) : (files.data ?? []).filter((f) => ids.includes(f.id));
      if (recs.length) await onPick(recs); onClose();
    } catch (x) { toast.fail(x); } finally { setBusy(false); }
  }
  const kinds: [string, string][] = visualOnly ? [['', 'All'], ['image', 'Image'], ['video', 'Video']] : [['', 'All'], ['image', 'Image'], ['video', 'Video'], ['audio', 'Audio'], ['doc', 'Document']];
  return (
    <Dialog title={visualOnly ? 'Choose a picture' : 'Choose a file'} onClose={onClose} wide>
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="row pick-k">
          <div className="seg" role="group" aria-label="Where from">{([['gallery', 'Gallery', Images], ...(nfts?.items.length ? [['collection', 'Collections', Gem]] : []), ['project', 'Projects', FolderSearch]] as [Kaynak, string, typeof Images][]).map(([k, l, I]) => <button type="button" key={k} data-ui className={mode === k ? 'on' : ''} aria-pressed={mode === k} onClick={() => gec(k)}><I size={15} />{l}</button>)}</div>
          {onFiles && <><button type="button" data-ui className="btn btn-glass btn-sm" disabled={busy} onClick={() => cihaz.current?.click()}><Laptop size={15} />{busy ? 'Loading…' : 'From device'}</button>
            <input ref={cihaz} type="file" hidden multiple={multiple} accept={accept ?? (visualOnly ? 'image/*,video/*' : undefined)} onChange={async (e) => { const l = Array.from(e.target.files ?? []); e.target.value = ''; if (!l.length) return; setBusy(true); try { await onFiles(multiple ? l : l.slice(0, 1)); onClose(); } finally { setBusy(false); } }} /></>}
        </div>
        <div className="row">
          {mode === 'collection' && <select id="mp-kol" className="select" style={{ width: 'auto', maxWidth: '100%' }} aria-label="Collection" value={kol} onChange={(e) => { setKol(e.target.value); setKac(60); }}><option value="" data-ui>All</option>{nfts?.collections.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>}
          {mode === 'project' && (
            <select id="mp-proj" className="select" style={{ width: 'auto' }} value={projectId} onChange={(e) => { setProj(e.target.value); setSel([]); }}>
              {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.icon ?? '✦'} {p.title}</option>)}
            </select>
          )}
          {mode !== 'collection' && <div className="seg">{kinds.map(([k, l]) => <button type="button" key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div>}
          <input id="mp-q" className="input" style={{ width: 'auto', flex: 1, minWidth: 120 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="pick-grid">
          {mode === 'collection' ? <><div className="pgal">{eserler.slice(0, kac).map((n) => { const k = artKey(n), on = sel.includes(k); return <figure key={k} className={`pgal-item${on ? ' sel' : ''}`} style={{ touchAction: 'auto' }} role="checkbox" aria-checked={on} aria-label={n.name} tabIndex={0} onClick={() => (multiple ? toggle(k) : void done([k]))} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (multiple) toggle(k); else void done([k]); } }}><div className="pgal-img"><img src={n.thumb!} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></div><span className="pgal-check">{on && <Check size={14} />}</span><figcaption><span className="no-i18n">{n.name}</span></figcaption></figure>; })}</div>
            {eserler.length > kac && <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}><button type="button" className="btn btn-glass btn-sm" onClick={() => setKac(kac + 60)}><Plus size={14} />Show more</button></div>}</>
          : pool.length === 0 ? <Empty title="No media">{mode === 'project' ? 'No suitable media in this project’s gallery.' : 'No suitable media in the gallery.'}</Empty> : (
            <div className="pgal">{pool.map((f) => <SelectTile key={f.id} file={f} selected={sel.includes(f.id)} onToggle={() => (multiple ? toggle(f.id) : done([f.id]))} />)}</div>
          )}
        </div>
        {multiple && (
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">{sel.length ? `${sel.length} selected` : 'You can select multiple media'}
              {mode !== 'collection' && pool.length > 0 && <> · <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSel(sel.length === pool.length ? [] : pool.map((f) => f.id))}>{sel.length === pool.length ? 'Clear selection' : 'Select all'}</button></>}</span>
            <span className="row"><button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary btn-sm" disabled={!sel.length || busy} onClick={() => done(sel)}>{busy ? 'Adding…' : `Add${sel.length ? ` (${sel.length})` : ''}`}</button></span>
          </div>
        )}
      </div>
    </Dialog>
  );
}

// ── "From device / From my journal" ──────────
export function MediaSources({ accept, multiple = true, busy, visualOnly, onFiles, onPicked, size = 'sm', id }: {
  accept?: string; multiple?: boolean; busy?: boolean; visualOnly?: boolean; size?: 'sm' | 'xs';
  onFiles: (files: File[]) => void | Promise<void>; onPicked: (files: FileRec[]) => void | Promise<void>; id: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [ac, setAc] = useState(false);
  const cls = size === 'xs' ? 'btn btn-ghost btn-sm' : 'btn btn-glass btn-sm';
  return (
    <span className="msrc">
      <button type="button" className={cls} disabled={busy} onClick={() => input.current?.click()}><Laptop size={14} />{busy ? 'Loading…' : 'From device'}</button>
      <button type="button" className={cls} disabled={busy} onClick={() => setAc(true)}><Images size={14} />From my journal</button>
      <input ref={input} id={id} type="file" multiple={multiple} hidden accept={accept} onChange={(e) => { const fl = Array.from(e.target.files ?? []); e.target.value = ''; if (fl.length) onFiles(multiple ? fl : fl.slice(0, 1)); }} />
      {ac && <MediaPickerDialog mode="gallery" visualOnly={visualOnly} multiple={multiple} onPick={onPicked} onClose={() => setAc(false)} />}
    </span>
  );
}

// ── Toplu işlem çubuğu ─────────────────────────────────
export function BulkBar({ selected, total, fromProject, linkedProjects, canCover, onCover, onAll, onClear }: {
  selected: string[]; total: number; fromProject: string | null; linkedProjects: string[];
  canCover?: boolean; onCover?: (fileId: string) => void; onAll: () => void; onClear: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [dlg, setDlg] = useState<'add' | 'move' | 'remove' | null>(null);
  const n = selected.length;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['files'] }); qc.invalidateQueries({ queryKey: ['projects'] }); };
  const run = async (fn: () => Promise<void>, ok: string) => { try { await fn(); refresh(); toast.ok(ok); onClear(); } catch (x) { toast.fail(x); } };
  const pname = (p: Project) => `${p.icon ?? '✦'} ${p.title}`;
  return (
    <div className="bulkbar" role="toolbar" aria-label="Bulk actions">
      <b>{n} selected</b>
      <button type="button" className="btn btn-ghost btn-sm" onClick={n === total ? onClear : onAll}>{n === total ? 'Clear selection' : `Select all (${total})`}</button>
      <button type="button" className="btn btn-glass btn-sm" disabled={!n} onClick={() => setDlg('add')}><FolderPlus size={14} />Add to project</button>
      {fromProject && <button type="button" className="btn btn-glass btn-sm" disabled={!n} onClick={() => setDlg('move')}><FolderInput size={14} />Move to another project</button>}
      {fromProject
        ? <ConfirmButton className="btn btn-ghost btn-sm" label={<><FolderX size={14} />Remove from this project</>} confirmText={`Remove ${n} media from this project? (They stay in Files)`}
            onConfirm={() => run(() => removeFromProject(selected, fromProject), 'Removed from project')} />
        : linkedProjects.length > 0 && <button type="button" className="btn btn-ghost btn-sm" disabled={!n} onClick={() => setDlg('remove')}><FolderX size={14} />Remove from project</button>}
      {canCover && n === 1 && onCover && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCover(selected[0])}>Set as cover</button>}
      <ConfirmButton className="btn btn-ghost btn-sm" label={<><Trash2 size={14} />Delete</>} confirmText={`Delete ${n} media everywhere?`} onConfirm={() => run(() => softDeleteFiles(selected), 'Deleted')} />
      <button type="button" className="btn btn-ghost icon-btn" onClick={onClear} aria-label="Done selecting"><X size={16} /></button>
      {dlg === 'add' && <ProjectPickDialog title={`Add ${n} media to a project`} exclude={fromProject ? [fromProject] : []} onClose={() => setDlg(null)}
        onPick={async (p) => { setDlg(null); await run(() => addManyToGallery(selected, p.id), `Added to ${pname(p)} gallery`); }} />}
      {dlg === 'move' && fromProject && <ProjectPickDialog title={`Move ${n} media to another project`} exclude={[fromProject]} onClose={() => setDlg(null)}
        onPick={async (p) => { setDlg(null); await run(() => moveFiles(selected, fromProject, p.id), `Moved to ${pname(p)}`); }} />}
      {dlg === 'remove' && <ProjectPickDialog title="Remove from which project?" only={linkedProjects} allowCreate={false} onClose={() => setDlg(null)}
        onPick={async (p) => { setDlg(null); await run(() => removeFromProject(selected, p.id), `Removed from ${pname(p)}`); }} />}
    </div>
  );
}
