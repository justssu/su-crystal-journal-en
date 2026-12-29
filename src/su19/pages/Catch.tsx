// "What's on your mind?": write or say it, line by line. Simple rules on this device find the place of each thought; one touch moves it elsewhere.
import { GorselDugme } from '../../components/Ekler';
import { useTaslak } from '../../lib/yazi';
import { SesDugme } from '../ses/SesKaydi';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, BookHeart, CheckSquare, Inbox, Lightbulb, Mic, Undo2 } from 'lucide-react';
import { PageHead } from '../../components/Shell';
import { useToast } from '../../components/ui';
import { useContacts, useProjects } from '../../lib/data';
import { formatShort, todayKey } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import type { InboxItem } from '../../components/QuickNote';
import { placeThought, TABLE, whereTo, type Kind, type Place } from '../catch';
import { renkOfText } from '../life';
import type { Renk } from '../pal';
import { Akis, Dab } from '../parts';
import { canTalk, useKonus } from '../konus';
import { play } from '../sound';

type Row = InboxItem & { moved_to: Place | null };

export function Catch() {
  const qc = useQueryClient(), toast = useToast(), projects = useProjects(), contacts = useContacts(), [v, setV] = useTaslak('zihin'), [busy, setBusy] = useState(false), [move, setMove] = useState<string | null>(null);
  const placed = useQuery({ queryKey: ['inbox', 'placed'], queryFn: async () => { const { data, error } = await supabase.from('inbox_items').select('*').not('processed_at', 'is', null).is('deleted_at', null).gte('processed_at', new Date(Date.now() - 864e5).toISOString()).order('processed_at', { ascending: false }).limit(12); if (error) throw error; return (data as Row[]).filter((r) => r.text && r.moved_to?.id && r.moved_to.type in TABLE); } }), rows = placed.data ?? [];
  const fresh = () => ['inbox', 'tasks', 'cal', 'ideas', 'blocks', 'pages'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
  const put = (t: string, k: Kind) => placeThought(t, k, projects.data ?? [], contacts.data ?? []);
  const drop = async (m: Place) => { const { error } = await supabase.from(TABLE[m.type]).update({ deleted_at: new Date().toISOString() }).eq('id', m.id); if (error) throw error; };
  async function catchIt(raw: string) { const lines = raw.split('\n').map((x) => x.trim()).filter(Boolean); if (!lines.length || busy) return; setBusy(true); try { for (const t of lines) { const to = await put(t, whereTo(t)), { error } = await supabase.from('inbox_items').insert({ kind: 'text', text: t, source: 'quick', processed_at: new Date().toISOString(), moved_to: to }); if (error) { await drop(to); throw error; } } setV(''); play('drop'); fresh(); } catch (x) { toast.fail(x); } finally { setBusy(false); } }
  async function change(r: Row, k: Kind | 'wait') { setMove(null); try { await drop(r.moved_to!); const { error } = await supabase.from('inbox_items').update(k === 'wait' ? { processed_at: null, moved_to: null } : { moved_to: await put(r.text!, k) }).eq('id', r.id); if (error) throw error; play('whoosh'); fresh(); } catch (x) { toast.fail(x); } }
  async function undoAll() { setBusy(true); try { for (const r of rows) { await drop(r.moved_to!); await supabase.from('inbox_items').update({ processed_at: null, moved_to: null }).eq('id', r.id); } play('undo'); fresh(); toast.ok('They are waiting below again'); } catch (x) { toast.fail(x); } finally { setBusy(false); } }
  const konus = useKonus((t) => void catchIt(t), { lines: true }), mic = konus.on, heard = konus.heard, [sq, setSq] = useSearchParams();
  // the phone widget opens this page already listening
  useEffect(() => { if (sq.get('say')) { setSq({}, { replace: true }); konus.start(); } }, [sq]); // eslint-disable-line react-hooks/exhaustive-deps
  const rk = (r: Row): Renk => renkOfText(r.text) ?? ({ task: 'is', idea: 'ogren', journal: 'atolye' } as const)[r.moved_to!.type];
  return (
    <>
      <PageHead title="What’s on your mind?" sub="Write or say it; the journal sorts the rest." />
      <div className="yakala"><div className="sutun">
        <section className="glass panel yaka-y">{rows.slice().reverse().map((r) => <p key={r.id} className="yaka-l no-i18n" data-r={rk(r)}>{r.text}</p>)}<textarea id="inbox-note" className="tek" rows={2} value={v} disabled={busy} aria-label="What’s on your mind?" placeholder={rows.length ? 'Keep writing' : 'Write one thing and press Enter'} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void catchIt(v); } }} /></section>
        <section className="glass panel yaka-s"><Akis key={mic ? 'a' : 'b'} pal={['ogren', 'is', 'insan', 'beden', 'atolye']} t={mic ? 13 : 8} amp={mic ? 22 : 12} h={64} glass={false} />{canTalk && <button type="button" {...konus.bind} className={`btn mik-b ${mic ? 'btn-danger' : 'krom'}`}><Mic size={16} />{mic ? 'Listening…' : 'Hold and talk'}</button>}<GorselDugme className="btn krom gor-b" boy={16} onPick={async (l) => { for (const f of l) { const { error } = await supabase.from('inbox_items').insert({ kind: 'image', file_id: f.id, text: null, source: 'quick' }); if (error) throw error; } void qc.invalidateQueries({ queryKey: ['inbox'] }); toast.ok('Saved to the inbox ✦'); }} /><SesDugme yazi className="btn krom" boy={16} hedef={() => ({ k: 'kutu' })} /><p className="small">{mic ? <span className="no-i18n">{heard || '…'}</span> : 'On your phone, use Share → SU’rreal to send links and photos here.'}</p></section></div>
        <section className="glass panel"><div className="panel-head"><h2>Found their place</h2>{!!rows.length && <span className="count">{rows.length} thoughts</span>}</div>
          {!rows.length && <p className="muted">What you write here goes to its own page by itself, and you see where.</p>}
          <div className="yaka-r">{rows.map((r) => <div key={r.id} className="yaka-i"><Dab renk={rk(r)} size={30} /><span><b className="no-i18n">{r.text}</b><small data-r={rk(r)}>{r.moved_to!.type === 'task' ? <><span>{r.moved_to!.day === todayKey() ? 'Today, tasks' : formatShort(r.moved_to!.day ?? todayKey())}</span>{r.moved_to!.sub && <span className="no-i18n">, {r.moved_to!.sub}</span>}</> : r.moved_to!.type === 'idea' ? 'Ideas' : 'Today’s journal'}</small></span><button type="button" className="btn btn-glass btn-sm" aria-expanded={move === r.id} onClick={() => setMove(move === r.id ? null : r.id)}><ArrowLeftRight size={13} />Move</button>
            {move === r.id && <div className="row yaka-m">{([['task', 'Task', CheckSquare], ['idea', 'Idea', Lightbulb], ['journal', 'Journal', BookHeart], ['wait', 'Leave it here', Inbox]] as const).filter(([k]) => k !== r.moved_to!.type).map(([k, l, I]) => <button key={k} type="button" className="btn btn-glass btn-sm" onClick={() => void change(r, k)}><I size={13} />{l}</button>)}</div>}</div>)}</div>
          {!!rows.length && <div className="row" style={{ marginTop: 14 }}><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void undoAll()}><Undo2 size={15} />Undo all</button><span className="small">If it went to the wrong place, press “Move”.</span></div>}</section></div>
    </>
  );
}
