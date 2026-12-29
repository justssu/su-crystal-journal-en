// On this day: the same day through the years, a random old page, and the days written so far, month by month.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, PenLine, Search, Shuffle, X } from 'lucide-react';
import { PageHead } from '../../components/Shell';
import { Empty } from '../../components/ui';
import { openSearch } from '../../crystal/Nav';
import { useAllPages } from '../../lib/data';
import { addDays, formatLong, isValidKey, MONTHS, parseKey, todayKey } from '../../lib/dates';
import { useMemories, useOnThisDay, type Ago, type Memory } from '../../lib/memories';
import { agoText, MemoryBody } from '../Anilar';
import { useDil } from '../dil';
import { play } from '../sound';

function Card({ m, head }: { m: Memory; head: string }) {
  return (
    <section className="glass panel ani-k">
      <div className="panel-head"><h2 className="no-i18n">{head}</h2><Link className="btn btn-glass btn-sm" to={`/journal/${m.day}`}><BookOpen size={14} />Open that day</Link></div>
      <p className="ani-g"><span>{formatLong(m.day)}</span></p>
      <MemoryBody m={m} full />
    </section>
  );
}
export default function Memories() {
  const L = useDil(), nav = useNavigate(), [sp] = useSearchParams(), today = todayKey(), asked = sp.get('day') ?? undefined, day = isValidKey(asked) && asked <= today ? asked : today, now = day === today;
  const o = useOnThisDay(day), pages = useAllPages(), [luck, setLuck] = useState<string | null>(null), lucky = useMemories(luck ? [luck] : []);
  const days = useMemo(() => (pages.data ?? []).flatMap((p) => (p.journal_day ? [p.journal_day] : [])).sort().reverse(), [pages.data]), past = days.filter((d) => d < today && d !== luck);
  const months = useMemo(() => { const g = new Map<string, string[]>(); days.forEach((d) => g.set(d.slice(0, 7), [...(g.get(d.slice(0, 7)) ?? []), d])); return [...g]; }, [days]);
  const go = (d: string) => { setLuck(null); nav(d === today ? '/memories' : `/memories?day=${d}`); };
  const cards = (l: { ago: Ago; m: Memory }[]) => l.map((x) => <Card key={x.m.day} m={x.m} head={agoText(x.ago, L, now)} />);
  return (
    <>
      <PageHead title="On This Day" sub={formatLong(day)}>
        <div className="row gun-ok"><button type="button" className="btn btn-glass icon-btn" aria-label="Previous day" onClick={() => go(addDays(day, -1))}><ChevronLeft size={17} /></button>{!now && <button type="button" className="btn btn-glass" onClick={() => go(today)}><CalendarDays size={15} />Today</button>}<button type="button" className="btn btn-glass icon-btn" aria-label="Next day" disabled={now} onClick={() => go(addDays(day, 1))}><ChevronRight size={17} /></button></div>
        <button type="button" className="btn btn-primary" disabled={!past.length} onClick={() => { setLuck(past[Math.floor(Math.random() * past.length)]); play('whoosh'); }}><Shuffle size={15} />Surprise me</button>
        <button type="button" className="btn btn-glass" onClick={openSearch}><Search size={15} />Search</button>
      </PageHead>
      <div className="ani-liste">
        {luck && lucky.list[0] && <div className="ani-sans"><Card m={lucky.list[0]} head={L('A page from the past', 'Geçmişten bir sayfa')} /><button type="button" className="btn btn-glass btn-sm" onClick={() => setLuck(null)}><X size={14} />Close</button></div>}
        {luck && !lucky.isLoading && !lucky.list[0] && <section className="glass panel"><p className="muted">That page is still empty. Try another one.</p></section>}
        {o.isLoading ? <p className="muted">Loading…</p> : o.error ? <section className="glass panel"><p>Your memories could not be opened just now.</p></section> : (
          <>
            {cards(o.years)}
            {!o.years.length && <section className="glass panel"><Empty title="No earlier year has this day yet">Write a few lines today; next year they will find you here.</Empty><div className="row" style={{ justifyContent: 'center' }}><Link className="btn btn-glass" to={`/journal/${day}`}><PenLine size={15} />Write on this day</Link></div></section>}
            {cards(o.near)}
          </>
        )}
        {months.length > 0 && <section className="glass panel"><div className="panel-head"><h2>Written days</h2><span className="count">{days.length}</span></div>
          <div className="ani-aylar">{months.map(([ym, l]) => <div key={ym}><b>{`${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`}</b><div className="ani-gun">{[...l].reverse().map((d) => <Link key={d} to={`/journal/${d}`} className="btn btn-glass btn-sm" aria-label={formatLong(d)} title={formatLong(d)}>{parseKey(d).d}</Link>)}</div></div>)}</div></section>}
      </div>
    </>
  );
}
