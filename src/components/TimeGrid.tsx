// Day ve hafta için saatlik ızgara. Fare ve dokunmatikte aynı işaretçi olaylarıyla sürükle / boyutlandır.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPE } from 'react';
import { Link } from 'react-router-dom';
import { dayKeyOf, formatShort, hhmm, minutesOf, todayKey, toInstant, WEEKDAYS_SHORT, weekdayOf, type DayKey } from '../lib/dates';
import { PRIORITY_LABEL, type CalEvent, type Holiday, type Task } from '../lib/types';
import { flag } from '../lib/countries';
import { renkOfTask, renkOfText } from '../su19/life';
import type { Renk } from '../su19/pal';
import { Tup } from '../su19/parts';
import { useProjects } from '../lib/data';

/** room for the glass tube at the left of every day */
const TUBE = 28;

const DAY_START = 8 * 60, DAY_END = 23 * 60, SNAP = 15;

export type GridItem = { kind: 'task'; rec: Task } | { kind: 'event'; rec: CalEvent };
type Placed = GridItem & { col: number; start: number; end: number; lane: number; lanes: number };

function hourPx() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hour')) || 56;
}

function place(items: GridItem[], days: DayKey[]): Placed[] {
  const out: Placed[] = [];
  days.forEach((d, col) => {
    const dayItems = items.flatMap((it) => {
      const s = it.rec.starts_at!, e = it.rec.ends_at ?? it.rec.starts_at!;
      if (dayKeyOf(s) > d || dayKeyOf(e) < d) return [];
      if (it.kind === 'event' && it.rec.all_day) return [];
      const start = dayKeyOf(s) < d ? 0 : minutesOf(s);
      const end = dayKeyOf(e) > d ? 24 * 60 : Math.max(minutesOf(e), start + SNAP);
      return [{ ...it, col, start, end, lane: 0, lanes: 1 } as Placed];
    }).sort((a, b) => a.start - b.start || b.end - a.end);
    // Çakışan öğeleri yan yana şeritlere yerleştir
    let group: Placed[] = [], groupEnd = -1;
    const flush = () => { const n = Math.max(...group.map((g) => g.lane)) + 1; group.forEach((g) => (g.lanes = n)); group = []; };
    for (const it of dayItems) {
      if (it.start >= groupEnd && group.length) flush();
      const used = new Set(group.filter((g) => g.end > it.start).map((g) => g.lane));
      let lane = 0; while (used.has(lane)) lane++;
      it.lane = lane; group.push(it); groupEnd = Math.max(groupEnd, it.end);
    }
    if (group.length) flush();
    out.push(...dayItems);
  });
  return out;
}

/** Minutes from the start of a box to the next one under it in the same place (or to the foot of the day): it may not grow further than that. */
function yerOf(p: Placed, all: Placed[], son: number) {
  let y = son - p.start;
  for (const q of all) if (q !== p && q.col === p.col && q.start >= p.end && q.lane / q.lanes < (p.lane + 1) / p.lanes - 0.001 && p.lane / p.lanes < (q.lane + 1) / q.lanes - 0.001) y = Math.min(y, q.start - p.start);
  return y;
}

interface Props {
  days: DayKey[];
  items: GridItem[];
  allDay?: Map<DayKey, { label: string; cls: string; r?: Renk; onClick?: () => void }[]>;
  holidays?: Map<DayKey, Holiday[]>;
  onMove: (it: GridItem, day: DayKey, start: number, end: number) => void;
  onOpen: (it: GridItem) => void;
  onCreate: (day: DayKey, start: number) => void;
}

type Drag = { id: string; mode: 'move' | 'resize'; it: Placed; x0: number; y0: number; colW: number; dCol: number; dMin: number; moved: boolean };

export function TimeGrid({ days, items, allDay, holidays, onMove, onOpen, onCreate }: Props) {
  const placed = place(items.filter((i) => i.rec.starts_at), days);
  const bodyRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [now, setNow] = useState(() => new Date());
  const today = todayKey(), projects = useProjects().data, week = days.length > 1;
  const taban = hourPx(), [hp, setHp] = useState(taban), [dar, setDar] = useState<Map<string, number>>(new Map()), [ince, setInce] = useState(false), boru = ince ? 3 : TUBE; // narrow days: the paint tube gives its place to the words
  const minPx = hp / 60;
  const visStart = Math.min(DAY_START, ...placed.map((p) => p.start)), visEnd = Math.max(DAY_END, ...placed.map((p) => Math.min(p.end, 24 * 60)));
  const startHour = Math.floor(visStart / 60), endHour = Math.ceil(visEnd / 60);
  const top = (m: number) => (m - startHour * 60) * minPx;

  // No box may lie on the next one: an hour becomes as tall as the words of the fullest box need (up to 2.6 times); where even that is not enough, the box shows fewer lines.
  const olc = useRef(() => {}); olc.current = () => {
    const els = bodyRef.current?.querySelectorAll<HTMLElement>('.tg-item'); if (!els || els.length !== placed.length || drag) return;
    const boy = placed.map((p, i) => { const e = els[i], a = e.style.minHeight, b = e.style.maxHeight, c = e.className; e.style.minHeight = '0'; e.style.maxHeight = 'none'; e.classList.remove('dar', 'tek'); const h = e.offsetHeight, tm = (e.querySelector('.tm') as HTMLElement).offsetHeight, genis = e.offsetWidth > 170; e.style.minHeight = a; e.style.maxHeight = b; e.className = c; return { h, tm, yer: yerOf(p, placed, endHour * 60), genis }; });
    const yeni = Math.ceil(Math.min(taban * 2.6, Math.max(taban, ...boy.map((b) => ((b.genis && b.yer < 45 ? 28 : b.h + 4) * 60) / b.yer)))), d = new Map<string, number>();
    boy.forEach((b, i) => { const m = (b.yer * yeni) / 60 - 4; if (b.h > m + 0.5) d.set(placed[i].rec.id + placed[i].col, Math.max(0, Math.floor((m - 9 - b.tm) / 17))); });
    setInce(week && bodyRef.current!.clientWidth / days.length < 112); setHp(yeni); setDar((o) => (o.size === d.size && [...d].every(([k, v]) => o.get(k) === v) ? o : d));
  };
  useLayoutEffect(() => olc.current());
  useEffect(() => { const e = bodyRef.current; if (!e) return; let w = 0; const ro = new ResizeObserver(() => { if (e.clientWidth !== w) { w = e.clientWidth; olc.current(); } }); ro.observe(e); void document.fonts?.ready.then(() => olc.current()); return () => ro.disconnect(); }, []);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);

  function down(e: RPE, it: Placed, mode: Drag['mode']) {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const colW = (bodyRef.current?.getBoundingClientRect().width ?? 0) / days.length;
    setDrag({ id: it.rec.id, mode, it, x0: e.clientX, y0: e.clientY, colW, dCol: 0, dMin: 0, moved: false });
  }
  function move(e: RPE) {
    if (!drag) return;
    const dy = e.clientY - drag.y0, dx = e.clientX - drag.x0;
    const moved = drag.moved || Math.abs(dy) > 4 || Math.abs(dx) > 4;
    const dMin = Math.round(dy / minPx / SNAP) * SNAP;
    const dCol = drag.mode === 'move' && days.length > 1 ? Math.max(-drag.it.col, Math.min(days.length - 1 - drag.it.col, Math.round(dx / drag.colW))) : 0;
    setDrag({ ...drag, dMin, dCol, moved });
  }
  function up() {
    if (!drag) return;
    const { it, mode, dMin, dCol, moved } = drag;
    setDrag(null);
    if (!moved) return onOpen(it);
    const dur = it.end - it.start;
    if (mode === 'move') {
      const start = Math.max(0, Math.min(24 * 60 - dur, it.start + dMin));
      onMove(it, days[it.col + dCol], start, start + dur);
    } else {
      onMove(it, days[it.col], it.start, Math.max(it.start + SNAP, Math.min(24 * 60, it.end + dMin)));
    }
  }

  function bgClick(e: React.MouseEvent, day: DayKey) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const m = Math.floor(((e.clientY - r.top) / minPx + startHour * 60) / 30) * 30;
    onCreate(day, Math.min(m, 23 * 60));
  }

  return (
    <div className="tg" style={{ ['--cols' as string]: days.length }}>
      <div className="tg-head">
        <div />
        {days.map((d) => (
          <div key={d} className={d === today ? 'today' : ''}>
            <Link to={`/day/${d}`} title={formatShort(d)}><span>{WEEKDAYS_SHORT[weekdayOf(d)]}</span><b data-g={d === today ? 'dial' : undefined}>{Number(d.slice(8))}</b></Link>
            {holidays?.get(d)?.filter((h) => h.kind !== 'observance').slice(0, 2).map((h) => (
              <div key={h.id} className="hols" title={`${h.local_name}${h.certainty !== 'confirmed' ? ' (unconfirmed)' : ''}`}>{flag(h.country)} {h.local_name}</div>
            ))}
          </div>
        ))}
      </div>
      {allDay && [...allDay.values()].some((v) => v.length) && (
        <div className="tg-allday">
          <div>All day</div>
          {days.map((d) => (
            <div key={d}>{allDay.get(d)?.map((a, i) => <button type="button" key={i} className={`pill ${a.cls}`} data-g="row" data-r={a.r ?? 'krom'} onClick={a.onClick}>{a.label}</button>)}</div>
          ))}
        </div>
      )}
      <div ref={scrollRef} style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'inherit', ['--hour' as string]: `${hp}px` }}>
        <div className="tg-hours" style={{ paddingTop: 8 }}>
          {Array.from({ length: endHour - startHour }, (_, i) => <div key={i}>{hhmm((startHour + i) * 60)}</div>)}
        </div>
        <div className={`tg-body${ince ? ' ince' : ''}`} ref={bodyRef} style={{ paddingTop: 8, height: (endHour - startHour) * hp + 8 }} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}>
          {days.map((d, col) => (
            <div key={d} className={`tg-col${d === today ? ' today' : ''}`} data-g={week ? 'panel' : undefined} style={{ gridColumn: col + 1, gridRow: 1, height: (endHour - startHour) * hp }} onClick={(e) => bgClick(e, d)}>
              <Tup className="dik tg-tup" r={col % 2 ? 'beden' : 'atolye'} v={d < today ? 1 : d > today ? 0 : (minutesOf(now) - startHour * 60) / ((endHour - startHour) * 60)} />
              {d === today && minutesOf(now) >= startHour * 60 && minutesOf(now) <= endHour * 60 && <div className="tg-now" style={{ top: top(minutesOf(now)) }} />}
            </div>
          ))}
          {drag?.moved && (() => {
            const it = drag.it, dur = it.end - it.start;
            const s = drag.mode === 'move' ? Math.max(0, Math.min(24 * 60 - dur, it.start + drag.dMin)) : it.start;
            const e = drag.mode === 'move' ? s + dur : Math.max(it.start + SNAP, it.end + drag.dMin);
            const col = it.col + drag.dCol;
            return <div className="tg-ghost" style={{ top: top(s) + 8, height: (e - s) * minPx, left: `calc(${(col / days.length) * 100}% + ${boru}px)`, width: `calc(${100 / days.length}% - ${boru + 9}px)`, right: 'auto' }}>
              <span className="mono small" style={{ padding: 4, color: 'var(--rose-600)' }}>{hhmm(s)}–{hhmm(e)}</span>
            </div>;
          })()}
          {placed.map((p) => {
            const isDrag = drag?.id === p.rec.id && drag.moved;
            const done = p.kind === 'task' && p.rec.status === 'done';
            const w = 100 / days.length;
            const ust = yerOf(p, placed, endHour * 60) * minPx - 4, sat = dar.get(p.rec.id + p.col);
            const cls = p.kind === 'event' ? `event ${p.rec.kind}` : 'task';
            return (
              <div key={`${p.kind}-${p.rec.id}-${p.col}`} className={`tg-item ${cls}${done ? ' done' : ''}${isDrag ? ' dragging' : ''}${sat == null ? '' : sat ? ' dar' : ' tek'}`} data-g="row" data-r={p.kind === 'task' ? renkOfTask(p.rec, projects) : renkOfText(p.rec.title) ?? 'insan'}
                style={{ top: top(p.start) + 8, minHeight: Math.min(ust, Math.max((p.end - p.start) * minPx - 2, 20)), maxHeight: ust, ['--sat' as string]: sat,
                  left: `calc(${p.col * w + (p.lane * w) / p.lanes}% + ${boru - (p.lane * boru) / p.lanes}px)`, width: `calc(${w / p.lanes}% - ${boru / p.lanes + 9}px)`, right: 'auto', opacity: isDrag ? 0.35 : undefined }}
                onPointerDown={(e) => down(e, p, 'move')}
                onKeyDown={(e) => { if (e.key === 'Enter') onOpen(p); }}
                tabIndex={0} role="button" aria-label={`${p.rec.title}, ${hhmm(p.start)}–${hhmm(p.end)}`}>
                <span className="tm ink">{hhmm(p.start)}–{hhmm(p.end % (24 * 60) || (p.end ? 24 * 60 : 0))}</span>
                <b className="tg-title">{p.rec.title}</b>
                {(() => {
                  const desc = p.rec.description?.replace(/[*_~={}|#>`[\]]/g, '').trim();
                  const tall = true;
                  const tags = p.kind === 'task'
                    ? [<span key="p" className={`tg-tag pr-${p.rec.priority}`}>{PRIORITY_LABEL[p.rec.priority]}</span>, ...(p.rec.category ? [<span key="c" className="tg-tag cat">{p.rec.category}</span>] : [])]
                    : p.rec.location ? [<span key="l" className="tg-tag cat">📍 {p.rec.location}</span>] : [];
                  return <>
                    {tags.length > 0 && <span className="tg-tags">{tags}</span>}
                    {desc && tall && <span className="tg-desc">{desc}</span>}
                  </>;
                })()}
                <div className="tg-resize" onPointerDown={(e) => down(e, p, 'resize')} aria-hidden />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Taşıma sonucunu kayda uygular: başlangıç/bitiş ISO döndürür. */
export function movedTimes(day: DayKey, start: number, end: number) {
  return { starts_at: toInstant(day, start), ends_at: toInstant(day, Math.min(end, 24 * 60 - 1)) };
}
