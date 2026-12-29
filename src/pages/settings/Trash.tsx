// Çöp kutusu: deleted_at dolu her kayıt; geri getir veya kalıcı sil. Silinenler kullanıcı silene kadar kalır.
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArchiveRestore, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import { signedUrl } from '../../lib/data';
import { supabase } from '../../lib/supabase';
import { ConfirmButton, useToast } from '../../components/ui';

type Row = { table_name: string; id: string; title: string; deleted_at: string };
const LABEL: Record<string, string> = { tasks: 'Task', events: 'Event', projects: 'Project', journal_blocks: 'Journal item', files: 'File', social_posts: 'Post', contacts: 'Contact', ideas: 'Idea', notes: 'Note', project_stages: 'Stage', interactions: 'Interaction', pages: 'Page', opportunities: 'Opportunity', artworks: 'Artwork', application_kit: 'Application text', tags: 'Tag', inbox_items: 'Inbox item' };

export function TrashSettings() {
  const qc = useQueryClient();
  const toast = useToast();
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['trash'], queryFn: async () => { const { data, error } = await supabase.rpc('trash_list'); if (error) throw error; return (data as Row[]).sort((a, b) => b.deleted_at.localeCompare(a.deleted_at)); } });
  const kinds = useMemo(() => [...new Set((list.data ?? []).map((r) => r.table_name))], [list.data]);
  const rows = (list.data ?? []).filter((r) => !filter || r.table_name === filter);
  async function restore(r: Row) {
    const { error } = await supabase.from(r.table_name).update({ deleted_at: null }).eq('id', r.id);
    if (error) return toast.fail(error);
    toast.ok(`${LABEL[r.table_name] ?? 'Record'} restored ✦`); qc.invalidateQueries();
  }
  async function purge(r: Row) {
    const { error } = await supabase.from(r.table_name).delete().eq('id', r.id);
    if (error) return toast.fail(error);
    toast.ok('Deleted forever'); qc.invalidateQueries({ queryKey: ['trash'] });
  }
  return (
    <section className="glass panel" id="trash" style={{ display: 'grid', gap: 12 }}>
      <div className="panel-head" style={{ marginBottom: 0 }}>
        <h2>Trash</h2>
        {kinds.length > 1 && <select id="trash-k" className="select" style={{ width: 'auto' }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter"><option value="">All ({list.data?.length})</option>{kinds.map((k) => <option key={k} value={k}>{LABEL[k] ?? k}</option>)}</select>}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Deleted items stay here until you delete them.</p>
      {list.isLoading && <p className="small muted">Loading…</p>}
      {list.data?.length === 0 && <p className="small muted">The trash is empty.</p>}
      <div className="bk-list trash-list">
        {rows.slice(0, 200).map((r) => (
          <div key={r.table_name + r.id} className={`bk-row trash-row${open === r.table_name + r.id ? ' open' : ''}`}>
            <button type="button" className="bk-main trash-toggle" aria-expanded={open === r.table_name + r.id} onClick={() => setOpen((o) => (o === r.table_name + r.id ? null : r.table_name + r.id))}>
              {open === r.table_name + r.id ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              <span><b>{r.title || 'Untitled'}</b><span className="small muted">{LABEL[r.table_name] ?? r.table_name} · deleted {new Date(r.deleted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
            </button>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-glass btn-sm" onClick={() => restore(r)}><ArchiveRestore size={13} />Restore</button>
              <ConfirmButton className="btn btn-ghost btn-sm" label={<><Trash2 size={13} />Delete forever</>} confirmText="Delete forever?" onConfirm={() => purge(r)} />
            </div>
            {open === r.table_name + r.id && <TrashPreview row={r} />}
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Preview: what the deleted item was (its main fields, page text, file picture) ──
const HIDE = new Set(['id', 'owner_id', 'deleted_at', 'props', 'position', 'sha256', 'storage_path', 'search', 'fts', 'parent_id', 'parent_task_id', 'project_id', 'contact_id', 'opportunity_id', 'day_id', 'page_id', 'file_id', 'recurrence_parent', 'ref_page_id', 'task_id']);
const NICE: Record<string, string> = { title: 'Title', name: 'Name', description: 'Description', body: 'Text', notes: 'Notes', status: 'Status', priority: 'Priority', category: 'Category', due_date: 'Due', starts_at: 'Starts', ends_at: 'Ends', created_at: 'Created', updated_at: 'Last edited', completed_at: 'Completed', url: 'Link', email: 'Email', phone: 'Phone', organization: 'Organization', follow_up_date: 'Follow-up', location: 'Location', kind: 'Type', mime: 'File type', size: 'Size', scheduled_at: 'Scheduled', deadline: 'Deadline', icon: 'Icon', color: 'Colour', slug: 'Slug', journal_day: 'Journal day' };
const plain = (t: string) => t.replace(/\[\[page:[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\{[a-z]:[^|]*\|([^}]*)\}/g, '$1').replace(/[*_~=]{1,2}/g, '');
function fmt(k: string, v: unknown): string {
  if (v == null || v === '') return '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (k === 'size' && typeof v === 'number') return v > 1e6 ? `${(v / 1e6).toFixed(1)} MB` : `${Math.round(v / 1e3)} KB`;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  if (typeof v === 'object') { const j = JSON.stringify(v); return j === '{}' || j === '[]' ? '' : j.slice(0, 200); }
  return plain(String(v));
}
function TrashPreview({ row }: { row: Row }) {
  const q = useQuery({
    queryKey: ['trash-peek', row.table_name, row.id],
    queryFn: async () => {
      const { data, error } = await supabase.from(row.table_name).select('*').eq('id', row.id).maybeSingle();
      if (error) throw error;
      const rec = (data ?? {}) as Record<string, unknown>;
      let text: string[] = [], img: string | null = null;
      if (row.table_name === 'pages') {
        const b = await supabase.from('page_blocks').select('type,content').eq('page_id', row.id).order('position').limit(40);
        text = (b.data ?? []).map((x) => { const c = x.content as { text?: string; checked?: boolean; title?: string }; const t = plain(c.text ?? c.title ?? ''); return x.type === 'todo' ? `${c.checked ? '☑' : '☐'} ${t}` : t; }).filter(Boolean);
      }
      const path = row.table_name === 'files' ? (rec.storage_path as string) : null;
      if (path && String(rec.mime ?? '').startsWith('image/')) img = await signedUrl(path).catch(() => null);
      if (row.table_name === 'artworks' && typeof rec.image_url === 'string') img = rec.image_url;
      return { rec, text, img };
    },
  });
  if (q.isLoading) return <div className="trash-peek"><p className="small muted">Loading…</p></div>;
  if (!q.data) return <div className="trash-peek"><p className="small muted">Could not load the details.</p></div>;
  const { rec, text, img } = q.data;
  const fields = Object.entries(rec).filter(([k, v]) => !HIDE.has(k) && !k.endsWith('_id') && fmt(k, v)).sort(([a], [b]) => (a in NICE ? 0 : 1) - (b in NICE ? 0 : 1));
  return (
    <div className="trash-peek no-i18n">
      {img && <img className="trash-img" src={img} alt="" loading="lazy" />}
      <dl className="trash-dl">
        {fields.map(([k, v]) => <div key={k} className={['description', 'body', 'notes'].includes(k) ? 'wide' : ''}><dt>{NICE[k] ?? k.replace(/_/g, ' ')}</dt><dd>{fmt(k, v)}</dd></div>)}
      </dl>
      {text.length > 0 && <div className="trash-text"><b className="small">Page content</b>{text.slice(0, 30).map((t, i) => <p key={i}>{t}</p>)}{text.length > 30 && <p className="small muted">…</p>}</div>}
    </div>
  );
}
