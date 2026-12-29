// Bildirim merkezi: hatırlatıcılar, yayın sonuçları. Realtime ile anında güncellenir.
import { eni, boyu } from '../lib/ekran';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, X } from 'lucide-react';
import { useNotifications } from '../lib/data';
import { supabase } from '../lib/supabase';
import { GlassLayer } from '../su19/parts';
import { dayKeyOf, formatRelative, hhmm, minutesOf } from '../lib/dates';

/** the dispatcher writes "Görev: Yarın · title": the title alone is the big line, the rest a small one; "Bugün" is said by the day above already */
const TUR: Record<string, string> = { 'Görev': 'Task', 'Etkinlik': 'Event' }, NE: Record<string, string> = { 'Yarın': 'Tomorrow', '15 dakika sonra': 'In 15 minutes' }, BOS = 'Hatırlatıcı zamanı geldi.';
function oku(t: string) { const m = t.match(/^(Görev|Etkinlik): (?:(Bugün|Yarın|15 dakika sonra) · )?(.+)$/); return m ? { kind: TUR[m[1]], when: NE[m[2] ?? ''], text: m[3] } : { kind: '', when: undefined, text: t }; }

export function NotificationBell() {
  const q = useNotifications();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), [at, setAt] = useState<CSSProperties>({});
  // the list stands over the whole notebook, never inside a page that could cut it; on a phone it fills the width of the screen
  function toggle() { const b = ref.current!.getBoundingClientRect(); setAt(eni() <= 760 ? {} : { top: b.bottom + 10, right: Math.max(16, eni() - b.right), maxHeight: boyu() - b.bottom - 40 }); setOpen(!open); }
  const list = q.data ?? [];
  const days: [string, typeof list][] = []; list.forEach((n) => { const d = dayKeyOf(n.created_at), l = days[days.length - 1]; if (l?.[0] === d) l[1].push(n); else days.push([d, [n]]); });
  const unread = list.filter((n) => !n.read_at).length;
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !panel.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }, z = () => setOpen(false); document.addEventListener('keydown', k); addEventListener('resize', z);
    document.addEventListener('mousedown', h); return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); removeEventListener('resize', z); };
  }, [open]);
  useEffect(() => { document.title = unread ? `(${unread}) SU'rreal Magical Journal` : "SU'rreal Magical Journal"; }, [unread]);
  async function markAll() {
    const ids = list.filter((n) => !n.read_at).map((n) => n.id);
    if (!ids.length) return;
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids);
    qc.invalidateQueries({ queryKey: ['notifications'] });
  }
  async function openItem(id: string, url: string | null) {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
    qc.invalidateQueries({ queryKey: ['notifications'] });
    setOpen(false);
    if (url) nav(url);
  }
  return (
    <div className="bell-wrap" ref={ref}>
      <button type="button" className="bell glass" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        {unread > 0
          ? <svg className="zil" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 1.8c-6 0-9.6 4.3-9.6 9.8v5l-1.3 2.9c-.4.9.1 1.8 1.1 1.8h19.6c1 0 1.5-.9 1.1-1.8l-1.3-2.9v-5c0-5.5-3.6-9.8-9.6-9.8Z" /><path d="M11.6 24.6a2.8 2.8 0 0 0 4.8 0" /><text className={unread > 9 ? 'cok' : undefined} x="14" y="16.8">{unread > 9 ? '9+' : unread}</text></svg>
          : <Bell size={18} />}
      </button>
      {open && createPortal(
        <div className="bell-kat" ref={panel} style={at}><GlassLayer /><div className="bell-panel" data-g="panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <h2>Notifications</h2>
            {unread > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={markAll}><CheckCheck size={13} />Mark all as read</button>}
            <button type="button" className="btn btn-ghost icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></button>
          </div>
          {list.length === 0 ? <p className="small muted" style={{ padding: 8 }}>No notifications yet. Reminders and publishing results appear here.</p> : (
            <div className="bell-list scroller"><div className="bell-in"><GlassLayer scroll />
              {days.map(([day, ns]) => (
                <section className="bell-day" key={day}>
                  <h3>{formatRelative(day)}</h3>
                  <div className="bell-tel-kat">
                    <i className="bell-tel" data-g="tel" />
                    {ns.map((n) => { const o = oku(n.title); return (
                      <button type="button" key={n.id} className={`bell-item${n.read_at ? '' : ' unread'}`} onClick={() => openItem(n.id, n.url)}>
                        <i className="bell-top" data-g="marble" />
                        <span className="bell-soz">
                          <b className={o.kind ? 'no-i18n' : undefined}>{o.text}</b>
                          {(o.kind || o.when) && <span className="bell-alt">{o.kind && <span>{o.kind}</span>}{o.when && <span>{o.when}</span>}</span>}
                          {n.body && n.body !== BOS && <span className="bell-alt">{n.body}</span>}
                        </span>
                        <time>{hhmm(minutesOf(n.created_at))}</time>
                      </button>
                    ); })}
                  </div>
                </section>
              ))}
            </div></div>
          )}
        </div><div className="bell-halkalar" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} data-g="halka" />)}</div></div>, document.getElementById('root') ?? document.body,
      )}
    </div>
  );
}
