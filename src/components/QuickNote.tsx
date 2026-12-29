// Quick note on Home, and what it shares with the Inbox page (kept apart, so Home does not load the whole page).
import { useTaslak } from '../lib/yazi';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox as InboxIcon, Send } from 'lucide-react';
import { useToast } from './ui';
import { supabase } from '../lib/supabase';

export interface InboxItem { id: string; kind: 'text' | 'link' | 'image' | 'file'; text: string | null; url: string | null; file_id: string | null; source: 'quick' | 'share'; created_at: string }

export function useInbox() {
  return useQuery({ queryKey: ['inbox'], queryFn: async () => {
    const { data, error } = await supabase.from('inbox_items').select('*').is('processed_at', null).is('deleted_at', null).order('created_at', { ascending: false }).limit(200);
    if (error) throw error; return data as InboxItem[];
  } });
}

/** Metni gelen kutusuna yazar (bağlantı ise link olarak). */
async function captureText(raw: string) {
  const v = raw.trim(); if (!v) return;
  const url = /^https?:\/\/\S+$/i.test(v) ? v : null;
  const { error } = await supabase.from('inbox_items').insert({ kind: url ? 'link' : 'text', text: url ? null : v, url, source: 'quick' });
  if (error) throw error;
}

export function QuickNote() {
  const inbox = useInbox();
  const qc = useQueryClient();
  const toast = useToast();
  const [v, setV] = useTaslak('not');
  async function save() { try { await captureText(v); setV(''); qc.invalidateQueries({ queryKey: ['inbox'] }); toast.ok('Saved to the inbox ✦'); } catch (x) { toast.fail(x); } }
  const n = inbox.data?.length ?? 0;
  return (
    <section className="glass panel qn">
      <label htmlFor="qn-text" className="qn-l"><InboxIcon size={15} /> Quick note</label>
      <div className="qn-row">
        <input id="qn-text" className="input" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="Catch a thought, a link, a to-do…" />
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={!v.trim()}><Send size={14} />Save</button>
        <Link to="/inbox" className="btn btn-glass btn-sm"><InboxIcon size={14} />Inbox{n ? ` · ${n}` : ''}</Link>
      </div>
    </section>
  );
}
