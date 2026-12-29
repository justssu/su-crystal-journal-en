import { DosyaCalar } from '../su19/ses/SesCalar';
import { Zaman } from '../components/Zaman';
import { useRef, useState, type DragEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FileText, Music, Film, Upload, Download } from 'lucide-react';
import { PageHead } from '../components/Shell';
import { ConfirmButton, Empty, formatBytes, useToast } from '../components/ui';
import { linkFile, uploadFile, useFileLinks, useFiles, useProjects, useSignedUrl, useSoftDelete } from '../lib/data';

import { supabase } from '../lib/supabase';
import type { FileRec } from '../lib/types';

export default function FilesPage() {
  const files = useFiles();
  const links = useFileLinks();
  const projects = useProjects();
  const qc = useQueryClient();
  const toast = useToast();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const ref = useRef<HTMLInputElement>(null);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    let reused = 0;
    try {
      for (const f of Array.from(list)) { const r = await uploadFile(f); if (r.reused) reused++; }
      qc.invalidateQueries({ queryKey: ['files'] });
      toast.ok(reused ? `Uploaded (${reused} files already existed)` : 'Files uploaded');
    } catch (x) { toast.fail(x); } finally { setBusy(false); }
  }
  const linksOf = (id: string) => (links.data ?? []).filter((l) => l.file_id === id);
  const list = (files.data ?? []).filter((f) => !filter || (filter === 'image' ? f.mime.startsWith('image/') : filter === 'video' ? f.mime.startsWith('video/') : filter === 'audio' ? f.mime.startsWith('audio/') : !/^(image|video|audio)\//.test(f.mime)));

  return (
    <>
      <PageHead title="Files">
        <div className="seg" data-ui>{[['', 'All'], ['image', 'Image'], ['video', 'Video'], ['audio', 'Audio'], ['doc', 'Document']].map(([k, l]) => <button type="button" key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
      </PageHead>
      <div className={`dropzone glass${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}>
        <Upload size={18} /> {busy ? 'Loading…' : 'Drop files here'} <button type="button" className="btn btn-glass btn-sm" disabled={busy} onClick={() => ref.current?.click()}>Choose files</button>
        <input ref={ref} id="f-input" type="file" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
        <div className="small">Each file is stored once and can be linked to multiple projects. Files are private to you and open via encrypted links.</div>
      </div>
      {files.data?.length === 0 && <section className="glass panel"><Empty title="No files yet" /></section>}
      <div className="file-grid">
        {list.map((f) => <FileCard key={f.id} f={f} linked={linksOf(f.id)} projects={projects.data ?? []}
          onLink={async (pid) => { try { await linkFile(f.id, 'project', pid); qc.invalidateQueries({ queryKey: ['files'] }); toast.ok('Linked to project'); } catch (x) { toast.fail(x); } }}
          onUnlink={async (lid) => { const { error } = await supabase.from('file_links').delete().eq('id', lid); if (error) toast.fail(error); else qc.invalidateQueries({ queryKey: ['files'] }); }} />)}
      </div>
    </>
  );
}

function FileCard({ f, linked, projects, onLink, onUnlink }: {
  f: FileRec; linked: { id: string; entity_type: string; entity_id: string }[]; projects: { id: string; title: string; color: string }[];
  onLink: (pid: string) => void; onUnlink: (lid: string) => void;
}) {
  const u = useSignedUrl(f.storage_path);
  const del = useSoftDelete('files');
  const toast = useToast();
  const projLinks = linked.filter((l) => l.entity_type === 'project');
  const Icon = f.mime.startsWith('audio/') ? Music : f.mime.startsWith('video/') ? Film : FileText;
  return (
    <div className="glass file-card">
      {f.mime.startsWith('audio/') ? <DosyaCalar file={f} sil={false} /> : <div className="thumb">{f.mime.startsWith('image/') && u.data ? <img src={u.data} alt={f.title} loading="lazy" /> : <Icon size={30} />}</div>}
      <b>{f.title}</b>
      <span className="small muted">{formatBytes(f.size)} · <Zaman at={f.created_at} />{linked.some((l) => l.entity_type === 'journal_day') ? ' · in journal' : ''}</span>
      <div className="row" style={{ gap: 4 }}>
        {projLinks.map((l) => { const p = projects.find((x) => x.id === l.entity_id); return p ? <span key={l.id} className="chip"><i className="dot" style={{ background: p.color }} />{p.title}<button type="button" onClick={() => onUnlink(l.id)} aria-label="Remove link" style={{ border: 0, background: 'none', cursor: 'pointer', padding: 0, marginLeft: 2 }}>×</button></span> : null; })}
      </div>
      {projects.length > 0 && (
        <select id={`fl-${f.id}`} className="select" value="" onChange={(e) => e.target.value && onLink(e.target.value)} style={{ padding: '6px 8px', fontSize: 12.5 }}>
          <option value="">Link to project…</option>
          {projects.filter((p) => !projLinks.some((l) => l.entity_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        {u.data ? <a className="btn btn-ghost btn-sm" href={u.data} target="_blank" rel="noopener noreferrer"><Download size={13} />Open</a> : <span />}
        <ConfirmButton label="Delete" className="btn btn-ghost btn-sm" confirmText="Delete?" onConfirm={async () => { try { await del.mutateAsync(f.id); toast.ok('File moved to trash'); } catch (x) { toast.fail(x); } }} />
      </div>
    </div>
  );
}
