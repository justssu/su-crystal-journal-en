// Quick search (⌘K / Ctrl+K): projeler, sayfalar, görevler, içerikler, kişiler, fırsatlar, fikirler ve sayfalar arası geçiş.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { pageHref, useAllPages, useContacts, useIdeas, useOpportunities, usePosts, useProjects, useTasks } from '../lib/data';
import { addMonths, dayKeyOf, formatLong, formatRelative, MONTHS, todayKey } from '../lib/dates';
import { useEditors } from './Editors';
import { artKey, useNfts } from '../lib/nft';
import { ART_STATUS_SHORT, money, useArtworks } from '../lib/artworks';
import { parsePast, plainWords } from '../lib/memories';
import { getPref, setPref } from '../lib/prefs';
import { TAG_ENTITY_LABEL, useTagLinks, useTags } from '../lib/tags';

type Filter = 'All' | 'Journal' | 'Tasks' | 'Ideas' | 'Pages' | 'Projects' | 'Artworks' | 'Contacts' | 'Tags';
const FILTERS: Filter[] = ['All', 'Journal', 'Tasks', 'Ideas', 'Pages', 'Projects', 'Artworks', 'Contacts', 'Tags'];
const IN: Record<string, Filter> = { Journal: 'Journal', Days: 'Journal', 'NFT artworks': 'Artworks', Collections: 'Artworks' };
const recents = (): string[] => { try { const v = JSON.parse(getPref('recent-search', '[]')); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []; } catch { return []; } };
type Item = { f?: Filter; group: string; label: string; hint?: string; icon: string; run: () => void; snippet?: string };
type Hit = { kind: 'page' | 'journal' | 'note' | 'idea'; id: string; parent_id: string | null; title: string; snippet: string };

/** «eşleşme» işaretlerini vurgular. */
function Snippet({ text }: { text: string }) {
  return <span className="cmdk-snip">{text.split(/(«[^»]*»)/).map((part, i) => (part.startsWith('«') ? <mark key={i}>{part.slice(1, -1)}</mark> : part))}</span>;
}
const norm = (s: string) => s.toLocaleLowerCase('en').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

export function QuickSearch() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  return (
    <>
      <button type="button" className="search-btn glass" onClick={() => setOpen(true)} aria-label="Search (⌘K)" title="Search (⌘K)"><Search size={18} /></button>
      {open && <Palette onClose={() => setOpen(false)} />}
    </>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const { openTask, openPost, openEvent } = useEditors();
  const projects = useProjects(), pages = useAllPages(), tasks = useTasks(), posts = usePosts(), contacts = useContacts(), opps = useOpportunities(), ideas = useIdeas();
  const nfts = useNfts();
  const arts = useArtworks();
  const tags = useTags(), tagLinks = useTagLinks();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [filter, setFilter] = useState<Filter>('All'), [recent, setRecent] = useState(recents);
  // a search that led somewhere is remembered on this device
  const keep = () => { const v = q.trim(); if (v.length < 2) return; setPref('recent-search', JSON.stringify([v, ...recents().filter((x) => norm(x) !== norm(v))].slice(0, 6))); };
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const go = (to: string) => () => { nav(to); onClose(); };
  const act = (f: () => void) => () => { onClose(); f(); };

  const all: Item[] = useMemo(() => [
    { group: 'Quick actions', label: 'New task', icon: '＋', run: act(() => openTask({ due_date: todayKey() })) },
    { group: 'Quick actions', label: 'New content (social media)', icon: '✦', run: act(() => openPost({})) },
    { group: 'Quick actions', label: 'New event', icon: '◷', run: act(() => openEvent({})) },
    ...[['Home', '/'], ['Journal', '/journal'], ['On This Day', '/memories'], ['Tags', '/tags'], ['Today', `/day/${todayKey()}`], ['Calendar', '/calendar/year'], ['Tasks', '/tasks'], ['My Projects', '/projects'], ['Social Media', '/social'],
      ['Exhibitions & Opportunities', '/opportunities'], ['Contacts', '/contacts'], ['Inbox', '/inbox'], ['Pages', '/pages'], ['Artworks', '/artworks'], ['Application Kit', '/kit'], ['Ideas', '/ideas'], ['Shared Gallery', '/gallery'], ['My Collections', '/collections'], ['Files', '/files'], ['Settings', '/settings']]
      .map(([l, to]) => ({ group: 'Go', label: l, icon: '→', run: go(to) })),
    ...(projects.data ?? []).map((p) => ({ group: 'Projects', label: p.title, icon: p.icon ?? '✦', run: go(`/projects/${p.slug}`) })),
    ...(pages.data ?? []).filter((pg) => pg.journal_day).sort((a, b) => b.journal_day!.localeCompare(a.journal_day!)).map((pg) => ({ group: 'Journal', label: formatLong(pg.journal_day!), icon: '📔', run: go(`/journal/${pg.journal_day}`) })),
    ...(tags.data ?? []).map((t) => ({ group: 'Tags', label: `#${t.name}`, icon: '#', run: go(`/tags/${t.id}`) })),
    ...(pages.data ?? []).filter((pg) => !pg.journal_day).map((pg) => { const p = projects.data?.find((x) => x.id === pg.project_id); return { group: 'Pages', label: pg.title, hint: p?.title ?? 'Pages', icon: pg.icon ?? '📄', run: go(pageHref(pg, projects.data)) }; }),
    ...(tasks.data ?? []).filter((t) => t.status !== 'cancelled').map((t) => { const d = t.starts_at ? dayKeyOf(t.starts_at) : t.due_date; return { group: 'Tasks', label: t.title, hint: [t.status === 'done' ? 'Completed' : '', d ? formatRelative(d) : ''].filter(Boolean).join(' · '), icon: t.status === 'done' ? '✓' : '○', run: act(() => openTask(t)) }; }),
    ...(posts.data ?? []).map((p) => ({ group: 'Content', label: p.title, hint: p.scheduled_at ? formatRelative(dayKeyOf(p.scheduled_at)) : undefined, icon: '✦', run: act(() => openPost(p)) })),
    ...(opps.data ?? []).map((o) => ({ group: 'Opportunities', label: o.title, hint: o.organization ?? undefined, icon: '🏛', run: go(`/opportunities/${o.id}`) })),
    ...(contacts.data ?? []).map((c) => ({ group: 'Contacts', label: c.name, hint: c.organization ?? undefined, icon: '☺', run: go('/contacts') })),
    ...(arts.data ?? []).map((a) => ({ group: 'Artworks', label: a.title, hint: [a.year, ART_STATUS_SHORT[a.status], a.price != null ? money(a.price, a.currency) : ''].filter(Boolean).join(' · '), icon: '🖼️', run: go(`/artworks/${a.id}`) })),
    ...(nfts.data?.items ?? []).filter((n) => !arts.data?.some((a) => a.nft_key === artKey(n))).map((n) => ({ group: 'NFT artworks', label: n.name, hint: nfts.data!.collections.find((c) => c.slug === n.c)?.name, icon: '🖼️', run: go(`/collections/${n.c}?artwork=${n.contract.slice(0, 10).toLowerCase()}-${n.tokenId}`) })),
    ...(nfts.data?.collections ?? []).map((c) => ({ group: 'Collections', label: c.name, icon: '🖼️', run: go(`/collections/${c.slug}`) })),
    ...(ideas.data ?? []).map((i) => ({ group: 'Ideas', label: i.title, icon: '💡', run: go('/ideas') })),
  ], [projects.data, pages.data, tasks.data, posts.data, opps.data, contacts.data, ideas.data, nfts.data, arts.data, tags.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // İçerikte tam metin arama (sayfa blokları, günlük, notlar, fikirler) — 250 ms gecikmeli
  const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const hits = useQuery({ queryKey: ['search', dq], enabled: dq.length >= 2 && !dq.startsWith('#'), staleTime: 10_000, queryFn: async () => {
    const { data, error } = await supabase.rpc('search_content', { q: dq, max_rows: 60 });
    if (error) throw error; return data as Hit[];
  } });
  // one line for each page, the best match first
  const contentItems: Item[] = useMemo(() => (hits.data ?? []).filter((h, i, l) => l.findIndex((x) => x.id === h.id || (h.kind === 'journal' && x.kind === 'journal' && x.title === h.title)) === i).map((h) => {
    const pg = h.kind === 'page' ? pages.data?.find((x) => x.id === h.id) : undefined;
    const proj = h.parent_id ? projects.data?.find((x) => x.id === h.parent_id) : undefined;
    const day = h.kind === 'journal' ? h.title : pg?.journal_day;
    if (day) return { f: 'Journal' as const, group: 'In your journal', label: formatLong(day), icon: '📔', snippet: plainWords(h.snippet), run: go(`/journal/${day}`) };
    const to = h.kind === 'page' ? pageHref(pg ?? { id: h.id, project_id: h.parent_id }, projects.data)
      : h.kind === 'note' && proj ? `/projects/${proj.slug}/notes` : '/ideas';
    return { f: (h.kind === 'idea' ? 'Ideas' : 'Pages') as Filter, group: 'In content', label: h.title, hint: { page: 'Page', journal: 'Journal', note: 'Note', idea: 'Idea' }[h.kind], icon: { page: '📄', journal: '📔', note: '🗒️', idea: '💡' }[h.kind], snippet: plainWords(h.snippet), run: go(to) };
  }).sort((a, b) => Number(a.group !== 'In your journal') - Number(b.group !== 'In your journal')), [hits.data, pages.data, projects.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // #etiket: etiketler ve o etiketli kayıtlar
  const tagResults = useMemo((): Item[] | null => {
    const m = /^#(.*)$/.exec(q.trim()); if (!m) return null;
    const n = norm(m[1]);
    const hit = (tags.data ?? []).filter((t) => norm(t.name).includes(n));
    const out: Item[] = hit.map((t) => ({ group: 'Tags', label: `#${t.name}`, hint: `${(tagLinks.data ?? []).filter((l) => l.tag_id === t.id).length} items`, icon: '#', run: go(`/tags/${t.id}`) }));
    const exact = hit.filter((t) => !n || norm(t.name) === n || hit.length === 1);
    for (const t of exact) for (const l of (tagLinks.data ?? []).filter((x) => x.tag_id === t.id)) {
      const label = l.entity_type === 'task' ? tasks.data?.find((x) => x.id === l.entity_id)?.title
        : l.entity_type === 'page' ? pages.data?.find((x) => x.id === l.entity_id)?.title
        : l.entity_type === 'artwork' ? arts.data?.find((x) => x.id === l.entity_id)?.title
        : l.entity_type === 'contact' ? contacts.data?.find((x) => x.id === l.entity_id)?.name
        : l.entity_type === 'opportunity' ? opps.data?.find((x) => x.id === l.entity_id)?.title
        : ideas.data?.find((x) => x.id === l.entity_id)?.title;
      if (!label) continue;
      const it = all.find((a) => a.label === label && a.group.toLowerCase().startsWith(l.entity_type === 'opportunity' ? 'opport' : TAG_ENTITY_LABEL[l.entity_type].toLowerCase().slice(0, 4)));
      out.push({ group: `#${t.name}`, label, hint: TAG_ENTITY_LABEL[l.entity_type], icon: it?.icon ?? '•', run: it?.run ?? go(`/tags/${t.id}`) });
    }
    return out;
  }, [q, tags.data, tagLinks.data, all]); // eslint-disable-line react-hooks/exhaustive-deps

  // a day or a month typed as words: "24 aralık 2025", "last month", "geçen yıl bugün"
  const dayResults = useMemo((): Item[] => {
    const p = parsePast(q); if (!p) return [];
    if (p.kind === 'memories') return [{ group: 'Days', label: 'On This Day', icon: '↺', run: go('/memories') }];
    const wrote = new Set((pages.data ?? []).flatMap((x) => (x.journal_day ? [x.journal_day] : [])));
    if (p.kind === 'day') return [{ group: 'Days', label: formatLong(p.day), hint: wrote.has(p.day) ? 'Written' : 'Nothing written', icon: '📔', run: go(p.day > todayKey() ? `/day/${p.day}` : `/journal/${p.day}`) }];
    const [y, m] = p.ym.split('-').map(Number), next = addMonths(`${p.ym}-01`, 1);
    return [...[...wrote].filter((d) => d >= p.ym && d < next).sort().reverse().map((d) => ({ group: 'Days', label: formatLong(d), hint: 'Written', icon: '📔', run: go(`/journal/${d}`) })), { group: 'Days', label: `${MONTHS[m - 1]} ${y}`, hint: 'Calendar', icon: '◷', run: go(`/summary/${p.ym}`) }];
  }, [q, pages.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const results = useMemo(() => {
    if (tagResults) return tagResults.slice(0, 60);
    const n = norm(q.trim());
    if (filter !== 'All') {
      const inside = (i: Item) => (i.f ?? IN[i.group] ?? i.group) === filter, own = all.filter(inside), named = new Set(dayResults.map((d) => d.label));
      return n ? [...dayResults.filter(inside), ...own.filter((i) => norm(`${i.label} ${i.hint ?? ''}`).includes(n) && !named.has(i.label)).slice(0, 60), ...contentItems.filter(inside)] : own.slice(0, 40);
    }
    if (!n) return all.filter((i) => i.group === 'Quick actions' || i.group === 'Go' || i.group === 'Projects').slice(0, 30);
    const titles = all.filter((i) => norm(`${i.label} ${i.hint ?? ''}`).includes(n) && !(dayResults.length && i.group === 'Journal')).sort((a, b) => Number(!norm(a.label).startsWith(n)) - Number(!norm(b.label).startsWith(n))).slice(0, 40);
    // many titles must not push what is written in the journal out of sight
    return [...dayResults, ...titles.slice(0, 8), ...contentItems, ...titles.slice(8)];
  }, [q, all, contentItems, tagResults, dayResults, filter]);
  useEffect(() => setSel(0), [q, filter]);
  useEffect(() => { list.current?.querySelector('.cmdk-item.on')?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    if (e.key === 'Enter' && results[sel]) { keep(); results[sel].run(); }
  };
  let last = '';
  // over the whole notebook: inside the page it was cut off at the page's edge
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk" role="dialog" aria-label="Quick search">
        <input ref={input} id="cmdk-q" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder="Search everything · #tag for tags" autoComplete="off" />
        {!q.trim().startsWith('#') && <div className="cmdk-f" role="group" aria-label="Search in">{FILTERS.map((x) => <button type="button" key={x} data-ui className={`cmdk-c${x === filter ? ' on' : ''}`} aria-pressed={x === filter} onClick={() => { setFilter(x); input.current?.focus(); }}>{x}</button>)}</div>}
        <div className="cmdk-list" ref={list}>
          {!q.trim() && filter === 'All' && recent.length > 0 && <><div className="cmdk-group">Recent searches</div><div className="cmdk-son">{recent.map((r) => <button type="button" key={r} className="cmdk-c no-i18n" onClick={() => { setQ(r); input.current?.focus(); }}>{r}</button>)}<button type="button" className="cmdk-c" onClick={() => { setPref('recent-search', '[]'); setRecent([]); }}>Clear</button></div></>}
          {results.length === 0 && <p className="small muted" style={{ padding: 12 }}>{hits.isFetching ? 'Searching…' : hits.error && q.trim() ? 'Your writings could not be searched just now. Are you online?' : 'No results.'}</p>}
          {results.map((r, i) => {
            const head = r.group !== last ? <div className="cmdk-group">{r.group}</div> : null; last = r.group;
            return <div key={i}>{head}<button type="button" className={`cmdk-item${i === sel ? ' on' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => { keep(); r.run(); }}><span>{r.icon}</span><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>{r.hint && <span className="k">{r.hint}</span>}</button>{r.snippet && <Snippet text={r.snippet} />}</div>;
          })}
        </div>
      </div>
    </div>,
    document.getElementById('root') ?? document.body,
  );
}
