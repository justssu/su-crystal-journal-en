// Memories: one day of the past as a card (words, photos, mood, what was finished), and the box that brings it to Home and the journal.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, History, PenLine } from 'lucide-react';
import { smallPhoto } from '../lib/smallPhoto';
import { formatLong, todayKey } from '../lib/dates';
import { useOnThisDay, type Ago, type Memory } from '../lib/memories';
import type { FileRec } from '../lib/types';
import { TagList } from '../components/TagPicker';
import { MOOD_RENK } from './HomeBoxes';
import { useDil } from './dil';
import { InkPreview } from './ink';
import { Dab } from './parts';

type L = (en: string, tr: string) => string;
const MOOD: Record<string, [string, string]> = { calm: ['Calm', 'Sakin'], inspired: ['Inspired', 'İlhamlı'], happy: ['Happy', 'Mutlu'], tired: ['Tired', 'Yorgun'], anxious: ['Tense', 'Gergin'], radiant: ['Radiant', 'Işıl ışıl'], sad: ['Sad', 'Üzgün'], angry: ['Angry', 'Kızgın'] };
/** "Last year today", or "3 years earlier" when another day is being looked at */
export function agoText(a: Ago, L: L, now: boolean): string {
  const { n, unit } = a;
  if (unit === 'week') return now ? L('A week ago', 'Bir hafta önce') : L('A week earlier', 'Bir hafta öncesi');
  if (unit === 'month') return now ? L(n === 1 ? 'A month ago' : `${n} months ago`, n === 1 ? 'Bir ay önce' : `${n} ay önce`) : L(n === 1 ? 'A month earlier' : `${n} months earlier`, n === 1 ? 'Bir ay öncesi' : `${n} ay öncesi`);
  if (now) return n === 1 ? L('Last year today', 'Geçen yıl bugün') : L(`${n} years ago today`, `${n} yıl önce bugün`);
  return L(n === 1 ? 'A year earlier' : `${n} years earlier`, n === 1 ? 'Bir yıl öncesi' : `${n} yıl öncesi`);
}
function Foto({ f }: { f: FileRec }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; setSrc(null); smallPhoto(f.storage_path).then((u) => on && setSrc(u)).catch(() => undefined); return () => { on = false; }; }, [f.storage_path]);
  return <span className="cerceve ani-f" data-g="frame">{src ? <img src={src} alt={f.title} decoding="async" /> : <span className="ph" />}</span>;
}
/** the inside of a memory; `full` shows the drawing and all the small things too */
export function MemoryBody({ m, full = false }: { m: Memory; full?: boolean }) {
  const L = useDil(), mood = m.mood ? MOOD[m.mood] : null, photos = m.photos.slice(0, full ? 6 : 3), lines = [...m.done, ...m.events];
  const facts = [mood && { k: 'mood', t: L(...mood) }, m.done.length && { k: 'done', t: L(`${m.done.length} finished`, `${m.done.length} iş bitti`) }, m.events.length && { k: 'ev', t: L(`${m.events.length} ${m.events.length === 1 ? 'event' : 'events'}`, `${m.events.length} etkinlik`) }, m.ideas.length && { k: 'idea', t: L(`${m.ideas.length} ${m.ideas.length === 1 ? 'idea' : 'ideas'}`, `${m.ideas.length} fikir`) }, m.words > 0 && { k: 'w', t: L(`${m.words} ${m.words === 1 ? 'word' : 'words'}`, `${m.words} kelime`) }].filter(Boolean) as { k: string; t: string }[];
  // without a written page the day still says something: its goal, or what was done
  const text = m.text || m.goal || (lines.length ? lines.slice(0, 3).join(' · ') : m.ideas.slice(0, 3).join(' · '));
  return (
    <div className={`ani${photos.length ? ' ani-foto' : ''}${full ? ' ani-tam' : ''}`}>
      <div className="ani-y">
        {text && <p className="ani-t no-i18n">{text}</p>}
        {full && m.ink && m.pageId && <div className="ani-ink"><InkPreview pageId={m.pageId} /></div>}
        {full && m.text && lines.length > 0 && <p className="ani-n no-i18n">{lines.slice(0, 5).join(' · ')}</p>}
        <div className="ani-b no-i18n">{mood && <Dab renk={MOOD_RENK[m.mood!] ?? 'ev'} size={22} seed={3} />}{facts.map((f) => <span key={f.k}>{f.t}</span>)}</div>
        {full && m.pageId && <TagList type="page" id={m.pageId} />}
      </div>
      {photos.length > 0 && <div className="ani-r" data-n={photos.length}>{photos.map((f) => <Foto key={f.id} f={f} />)}</div>}
    </div>
  );
}
/** the box on Home and beside the journal page: the nearest year that has something, one touch from the rest */
export function MemoryBox({ day = todayKey(), title, quiet = false }: { day?: string; title: string; quiet?: boolean }) {
  const L = useDil(), o = useOnThisDay(day), g = o.best.find((x) => x.m.text || x.m.photos.length) ?? o.best[0], now = day === todayKey();
  if (!g && (quiet || o.isLoading || o.error)) return quiet ? null : <section className="glass panel ani-box"><div className="panel-head"><h2>{title}</h2></div><p className="muted">{o.error ? 'Your memories could not be opened just now.' : 'Loading…'}</p></section>;
  const more = o.best.length - 1;
  return (
    <section className="glass panel ani-box">
      <div className="panel-head"><h2>{title}</h2><Link className="more" to={now ? '/memories' : `/memories?day=${day}`}><span className="no-i18n">{more > 0 ? L(`${more} more`, `${more} anı daha`) : L('Memories', 'Anılar')}</span><ChevronRight size={15} /></Link></div>
      {g ? <><p className="ani-g"><b className="no-i18n">{agoText(g.ago, L, now)}</b><span>{formatLong(g.m.day)}</span></p><Link className="ani-l" to={`/journal/${g.m.day}`} aria-label={L('Open that day', 'O günü aç')}><MemoryBody m={g.m} /></Link></>
        : <div className="ani-bos"><History size={20} /><p>Nothing from this day yet. Write a few lines today; next year they will find you here.</p><Link className="btn btn-glass btn-sm" to="/journal"><PenLine size={14} />Write today</Link></div>}
    </section>
  );
}
