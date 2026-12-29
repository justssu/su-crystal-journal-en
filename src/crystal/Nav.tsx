// Gezinme: masaüstü sol sayfa, mobil kristal dok, "Journal" içindekiler sayfası ve "New" oluşturma sayfası.
// Dok sabitlemeleri ve son açılanlar cihazda tutulur (su:dock, su:recent). Dokta yukarı kaydırma içindekileri açar.
import { useTaslak } from '../lib/yazi';
import { eni } from '../lib/ekran';
import { kayitAc, yeniFikir } from '../su19/ses/SesKaydi';
import { kaydedilir } from '../su19/ses/kayitci';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { History, CalendarDays, CalendarHeart, CalendarPlus, CheckSquare, Files, FolderHeart, Gem, Home, Images, Landmark, Lightbulb, ListPlus, LayoutTemplate, LogOut, Megaphone, Pin, Plus, Search, Settings, Sparkles, Users, X, type LucideIcon, AudioLines, BellRing, NotebookPen, NotebookTabs, Inbox, Frame, BriefcaseBusiness, Hash, Pencil, PencilLine, Check, Droplets, Timer, MoonStar, FolderPlus, PinOff, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getPref, setPref } from '../lib/prefs';
import { todayKey } from '../lib/dates';
import { useEditors } from '../components/Editors';
import { useToast } from '../components/ui';
import { QuickLinks } from '../components/QuickLinks';
import { SideTree } from '../components/SideTree';
import { openNewTemplate } from '../lib/templates';
import { useNftEnabled } from '../lib/nft';
import { useProfile, saveQuickIdea } from '../lib/data';
import { useFavorites, usePrefsWriter, type NavRef } from '../lib/ui';
import { EditableItem, Sortable, useEditMode, useLayout, type LayoutItem } from '../lib/layout';
import { GlassLayer, Sign } from '../su19/parts';
import { bolumOf } from '../su19/pal';
import { play } from '../su19/sound';

type NavItem = { to: string; match: string; label: string; short: string; Icon: LucideIcon; hint: string };
export const NAV: NavItem[] = [
  // the design's own menu first; everything else follows under its group names
  { to: '/', match: '/', label: 'Home', short: 'Today', Icon: Home, hint: 'Daily summary' },
  { to: '/tasks', match: '/tasks', label: 'Tasks', short: 'Tasks', Icon: CheckSquare, hint: 'All to-dos' },
  { to: '/calendar/month', match: '/calendar', label: 'Calendar', short: 'Calendar', Icon: CalendarDays, hint: 'Year · month · week · agenda' },
  { to: '/projects', match: '/projects', label: 'My Projects', short: 'Projects', Icon: FolderHeart, hint: 'Exhibitions, collections' },
  { to: '/journal', match: '/journal', label: 'Journal', short: 'Journal', Icon: NotebookPen, hint: 'Write and draw today’s page' },
  { to: '/ideas', match: '/ideas', label: 'Ideas & Notes', short: 'Notes', Icon: Lightbulb, hint: 'On My Mind' },
  { to: '/gallery', match: '/gallery', label: 'Gallery', short: 'Gallery', Icon: Images, hint: 'Shared gallery, NFT artworks' },
  { to: '/artworks', match: '/artworks', label: 'Artworks', short: 'Artworks', Icon: Frame, hint: 'Inventory, certificates, price lists' },
  { to: '/contacts', match: '/contacts', label: 'Contacts', short: 'Contacts', Icon: Users, hint: 'Galleries, curators' },
  { to: '/summary', match: '/summary', label: 'Month in Review', short: 'Review', Icon: Sparkles, hint: 'Monthly & yearly summary to share' },
  { to: '/settings', match: '/settings', label: 'Preferences', short: 'Settings', Icon: Settings, hint: 'Preferences, notifications' },
  { to: '/day', match: '/day', label: 'Daily Plan', short: 'Day', Icon: CalendarHeart, hint: 'Hour-by-hour plan, journal' },
  { to: '/memories', match: '/memories', label: 'On This Day', short: 'Memories', Icon: History, hint: 'The same day in earlier years' },
  { to: '/habits', match: '/habits', label: 'Habits', short: 'Habits', Icon: Droplets, hint: 'Repeating things as water drops' },
  { to: '/focus', match: '/focus', label: 'Focus', short: 'Focus', Icon: Timer, hint: 'One thing, one quiet clock' },
  { to: '/evening', match: '/evening', label: 'Evening', short: 'Evening', Icon: MoonStar, hint: 'Close the day gently' },
  { to: '/inbox', match: '/inbox', label: 'Inbox', short: 'Inbox', Icon: Inbox, hint: 'Shared & quick notes' },
  { to: '/pages', match: '/pages', label: 'Pages', short: 'Pages', Icon: NotebookTabs, hint: 'Free pages, notes' },
  { to: '/tags', match: '/tags', label: 'Tags', short: 'Tags', Icon: Hash, hint: 'Everything by #tag' },
  { to: '/collections', match: '/collections', label: 'My Collections', short: 'Collection', Icon: Gem, hint: 'NFT collections' },
  { to: '/opportunities', match: '/opportunities', label: 'Exhibitions & Opportunities', short: 'Opportunities', Icon: Landmark, hint: 'Applications, dates' },
  { to: '/kit', match: '/kit', label: 'Application Kit', short: 'Kit', Icon: BriefcaseBusiness, hint: 'Bio, CV, statement · TR/EN' },
  { to: '/social', match: '/social', label: 'Social Media', short: 'Social', Icon: Megaphone, hint: 'Posting plan' },
  { to: '/files', match: '/files', label: 'Files', short: 'Files', Icon: Files, hint: 'Documents, images' },
  { to: '/templates', match: '/templates', label: 'Templates', short: 'Templates', Icon: LayoutTemplate, hint: 'Saved templates' },
  { to: '/trash', match: '/trash', label: 'Trash', short: 'Trash', Icon: Trash2, hint: 'Deleted items' },
];
/** Default menu groups (used until the user changes the menu groups in edit mode). Each group holds the items after it. */
const DEFAULT_NAV_GROUPS = [{ id: 'g_day', label: 'My day', before: '/day' }, { id: 'g_studio', label: 'Studio', before: '/collections' }, { id: 'g_settings', label: 'Files', before: '/files' }];
/** the order you turn through the sections: on phones it follows the bar at the bottom (Today, Calendar, Write, Tasks), then the menu; the night pages stand outside */
const PHONE_FIRST = ['/', '/calendar', '/journal', '/tasks'];
export function turnOrder(): NavItem[] { if (typeof window === 'undefined' || eni() > 760) return NAV; const first = PHONE_FIRST.map((m) => NAV.find((n) => n.match === m)!); return [...first, ...NAV.filter((n) => !PHONE_FIRST.includes(n.match) && n.match !== '/focus' && n.match !== '/evening')]; }
export const isActive = (pathname: string, n: NavItem) => (n.match === '/' ? pathname === '/' : pathname === n.match || pathname.startsWith(n.match + '/'));
export const openSearch = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));

const DEFAULT_PINS = ['/', '/calendar', '/tasks'];
function readLocalPins(): string[] { try { const v = JSON.parse(getPref('dock', '[]')); return Array.isArray(v) && v.length >= 2 ? v : DEFAULT_PINS; } catch { return DEFAULT_PINS; } }
/** Mobil alt çubuk sabitlemeleri (2–4 bölüm; profiles.ui_prefs.dock, cihazlar arasında eşitlenir). */
function useDockPins(): [string[], (p: string[]) => void] {
  const ui = useProfile().data?.ui_prefs;
  const write = usePrefsWriter();
  const pins = (ui?.dock?.length ? ui.dock : readLocalPins()).filter((m) => NAV.some((n) => n.match === m)).slice(0, 4);
  return [pins.length >= 2 ? pins : DEFAULT_PINS, (p) => { setPref('dock', JSON.stringify(p)); write((u) => ({ ...u, dock: p })); }];
}

/** Menü düzeni: NAV + menüye sabitlenen favoriler + gruplar; sıra, gizle, ad, simge. */
function useNavLayout() {
  const ui = useProfile().data?.ui_prefs ?? {};
  const write = usePrefsWriter();
  const pins = ui.nav_pins ?? [];
  const own = ui.layout?.nav?.groups;
  const groups = own ?? DEFAULT_NAV_GROUPS.map(({ id, label }) => ({ id, label }));
  const lay = useLayout('nav', own ? [
    ...NAV.map((n) => ({ id: n.match, label: n.label, icon: n.Icon })),
    ...pins.map((p) => ({ id: `pin:${p.id}`, label: p.label, icon: Pin })),
    ...groups.map((g) => ({ id: g.id, label: g.label })),
  ] : [
    // default: Studio and Settings groups sit right before their first item; pins go before the groups
    ...NAV.flatMap((n) => { const g = DEFAULT_NAV_GROUPS.find((x) => x.before === n.match); const it = { id: n.match, label: n.label, icon: n.Icon }; return g ? [{ id: g.id, label: g.label }, it] : [it]; })
      .flatMap((d) => (d.id === 'g_studio' ? [...pins.map((p) => ({ id: `pin:${p.id}`, label: p.label, icon: Pin })), d] : [d])),
  ], { register: false });
  const togglePin = (r: NavRef) => write((u) => { const l = u.nav_pins ?? []; return { ...u, nav_pins: l.some((x) => x.id === r.id) ? l.filter((x) => x.id !== r.id) : [...l, r] }; });
  const cur = (l: { groups?: { id: string; label: string }[] }) => l.groups ?? groups;
  const addGroup = () => lay.set((l) => ({ ...l, order: l.order ?? lay.items.map((i) => i.id), groups: [...cur(l), { id: `g_${Date.now().toString(36)}`, label: 'New group' }] }));
  const delGroup = (id: string) => lay.set((l) => ({ ...l, groups: cur(l).filter((g) => g.id !== id), order: (l.order ?? lay.items.map((i) => i.id)).filter((x) => x !== id) }));
  const collapse = (id: string) => lay.set((l) => { const c = l.collapsed ?? []; return { ...l, collapsed: c.includes(id) ? c.filter((x) => x !== id) : [...c, id] }; });
  return { lay, pins, groups, togglePin, addGroup, delGroup, collapse };
}

/** Masaüstü sol menü (düzenleme modunda sürükle, gizle, yeniden adlandır, grup, sabitle). */
export function DesktopNav({ hideHome = false }: { hideHome?: boolean }) {
  const loc = useLocation();
  const { on } = useEditMode();
  const [menu, setMenu] = useState(false);
  useEffect(() => { if (!on) setMenu(false); }, [on]);
  const { lay, pins, groups, togglePin, addGroup, delGroup } = useNavLayout();
  const fav = useFavorites();
  const navBy = new Map(NAV.map((n) => [n.match, n]));
  const pinBy = new Map(pins.map((p) => [`pin:${p.id}`, p]));
  const gIds = new Set(groups.map((g) => g.id));
  const collapsed = new Set<string>();
  let cur: string | null = null;
  const nftOn = useNftEnabled();
  const rows = lay.items.filter((it) => !(hideHome && it.id === '/' && !lay.layout.order?.includes('/') && !on) && (nftOn || it.id !== '/collections')).map((it) => { if (gIds.has(it.id)) { cur = it.id; return { it, g: null as string | null }; } return { it, g: cur }; });
  // a folded group still shows the page you are on
  const isOn = (id: string) => { const n = navBy.get(id); return n ? isActive(loc.pathname, n) : loc.pathname === pinBy.get(id)?.href; };
  const folded = (id: string, g: string | null) => !!g && collapsed.has(g) && !isOn(id);
  const body = (it: LayoutItem) => {
    const n = navBy.get(it.id), p = pinBy.get(it.id);
    const to = n?.to ?? p?.href ?? '/';
    const act = n ? isActive(loc.pathname, n) : loc.pathname === p?.href;
    return (
      <Link data-ui={NAV.some((n) => n.label === it.name) ? '' : undefined} key={it.id} to={to} className={act ? 'active' : ''} data-g="nav" data-r={bolumOf(to).renk} aria-current={act ? 'page' : undefined} title={it.name} onClick={(e) => on && e.preventDefault()}>
        {p && !it.iconName ? <span className="nav-emoji" aria-hidden="true">{p.icon ?? '★'}</span> : it.iconName && it.Icon ? <it.Icon size={20} strokeWidth={1.75} /> : <Sign name={bolumOf(to).isaret} size={34} />}<span className="lbl">{it.name}</span>
      </Link>
    );
  };
  // group names are quiet labels: no arrows, nothing folds away, every section stays one tap away
  const head = (it: LayoutItem) => <div key={it.id} className="nav-group-h" role="presentation"><span className="lbl">{it.name}</span></div>;
  // edit mode leaves the menu as it is until "Edit menu" is pressed: no buttons piled over every item
  if (!on || !menu) {
    return (
      <nav className="cr-nav" aria-label="Main menu">
        {on && <button type="button" className="btn btn-glass btn-sm nav-add" onClick={() => setMenu(true)}><Pencil size={14} /><span className="lbl">Edit menu</span></button>}
        {rows.map(({ it, g }) => (it.hidden || folded(it.id, g) ? null : gIds.has(it.id) ? head(it) : body(it)))}
      </nav>
    );
  }
  const unpinned = fav.list.filter((f) => !pins.some((p) => p.id === f.id));
  return (
    <nav className="cr-nav ed-nav" aria-label="Main menu (editing)">
      <button type="button" className="btn btn-primary btn-sm nav-add" onClick={() => setMenu(false)}><Check size={14} /><span className="lbl">Menu done</span></button>
      <Sortable ids={rows.map((r) => r.it.id)} onMove={lay.move}>
        {rows.map(({ it }) => (
          <EditableItem key={it.id} item={it} lay={lay} className={gIds.has(it.id) ? 'nav-g' : 'nav-r'}
            extra={gIds.has(it.id) ? <button type="button" className="ed-btn" aria-label={`Delete group ${it.name}`} title="Delete group" onClick={() => delGroup(it.id)}><Trash2 size={14} /></button>
              : pinBy.has(it.id) ? <button type="button" className="ed-btn" aria-label={`Unpin ${it.name}`} title="Unpin from menu" onClick={() => togglePin(pinBy.get(it.id)!)}><PinOff size={14} /></button> : undefined}>
            {gIds.has(it.id) ? head(it) : body(it)}
          </EditableItem>
        ))}
      </Sortable>
      <button type="button" className="btn btn-glass btn-sm nav-add" onClick={addGroup}><FolderPlus size={14} /><span className="lbl">Add group</span></button>
      {unpinned.length > 0 && (
        <div className="nav-favs">
          <span className="cr-cap"><Pin size={11} /> Pin favorites to menu</span>
          {unpinned.map((f) => <button key={f.id} type="button" className="chip" onClick={() => togglePin(f)}><Pin size={12} />{f.icon ? `${f.icon} ` : ''}{f.label}</button>)}
        </div>
      )}
    </nav>
  );
}
/** NAV öğesinin kullanıcı adı/simgesi (dok ve içindekiler için). */
function useNavNames() {
  const { lay, groups } = useNavLayout();
  const by = new Map(lay.items.map((i) => [i.id, i]));
  const nftOn = useNftEnabled();
  // the menu in its groups, as she ordered it; empty groups fall away
  const sections: { id: string; label: string; items: NavItem[] }[] = [{ id: 'ilk', label: '', items: [] }];
  for (const i of lay.items) { if (i.hidden) continue; const n = NAV.find((x) => x.match === i.id); if (n) { if (nftOn || n.match !== '/collections') sections.at(-1)!.items.push(n); } else if (groups.some((g) => g.id === i.id)) sections.push({ id: i.id, label: i.name, items: [] }); }
  return { by, sections: sections.filter((x) => x.items.length) };
}
function readRecent(): string[] { try { const v = JSON.parse(getPref('recent', '[]')); return Array.isArray(v) ? v : []; } catch { return []; } }

/** Son açılan bölümleri kaydeder (içindekiler sayfasının en üstünde görünür). */
export function useRecent() {
  const loc = useLocation();
  useEffect(() => {
    const n = NAV.find((x) => isActive(loc.pathname, x));
    if (!n) return;
    const r = [n.match, ...readRecent().filter((m) => m !== n.match)].slice(0, 5);
    setPref('recent', JSON.stringify(r));
  }, [loc.pathname]);
}

/** Alttan açılan kristal sayfa (mobil) / ortada pencere (masaüstü). */
function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => { play('open'); return () => play('close'); }, []);
  // aşağı kaydırarak kapat
  const y0 = useRef<number | null>(null), ic = useRef<HTMLDivElement>(null);
  return (
    <div className="cr-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <GlassLayer />
      <div className={wide ? 'cr-sheet cr-hepsi' : 'cr-sheet'} data-g="pop" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}
        onTouchStart={(e) => { y0.current = (ic.current?.scrollTop ?? 0) <= 0 ? e.touches[0].clientY : null; }}
        onTouchEnd={(e) => { if (y0.current != null && e.changedTouches[0].clientY - y0.current > 90) onClose(); y0.current = null; }}>
        <span className="cr-grab" aria-hidden="true" />
        <div className="cr-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="btn btn-glass icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="cr-ic scroller" ref={ic}><div className="cr-ic-in"><GlassLayer scroll />{children}</div></div>
      </div>
    </div>
  );
}

/** "New": görev, etkinlik, hatırlatma, paylaşım, fikir (hemen yazılır), günlük not. */
export function CreateSheet({ onClose }: { onClose: () => void }) {
  const { openTask, openEvent, openPost } = useEditors();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [idea, setIdea] = useTaslak('fikir-menu');
  const today = todayKey();
  const run = (f: () => void) => { onClose(); setTimeout(f, 30); };
  async function saveIdea() {
    if (!idea.trim()) return;
    try { await saveQuickIdea(idea); } catch (x) { return toast.fail(x); }
    setIdea(''); qc.invalidateQueries({ queryKey: ['ideas'] }); toast.ok('Idea written in the journal ✦'); onClose();
  }
  const acts: [string, string, LucideIcon, () => void][] = [
    ['Task', 'To today', ListPlus, () => openTask({ due_date: today })],
    ['Event', 'Calendar', CalendarPlus, () => openEvent({})],
    ['Reminder', 'Recurring', BellRing, () => openTask({ due_date: today, rrule: 'FREQ=DAILY' })],
    ['Post', 'Social media', Megaphone, () => openPost({})],
    ['Journal note', 'Today’s page', NotebookPen, () => nav(`/day/${today}`)],
    ...(kaydedilir ? [['Record voice', 'Keep the sound', AudioLines, () => void kayitAc(() => yeniFikir())] as [string, string, LucideIcon, () => void]] : []),
    ['Template', 'Make your own', LayoutTemplate, () => openNewTemplate()],
    ['Search', 'Everywhere', Search, openSearch],
  ];
  return (
    <Sheet title="Add to journal" onClose={onClose}>
      <div className="cr-acts">
        {acts.map(([l, h, I, f]) => (
          <button key={l} type="button" className="cr-act" onClick={() => run(f)}><span className="cr-gem"><I size={22} strokeWidth={1.7} /></span><b>{l}</b><small>{h}</small></button>
        ))}
      </div>
      <div className="cr-quick">
        <label htmlFor="cr-idea" className="cr-quick-l"><Sparkles size={15} /> Quick idea</label>
        <textarea id="cr-idea" className="textarea" rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveIdea(); }} placeholder="Write what comes to mind… (the first line becomes the title)" />
        <button type="button" className="btn btn-primary btn-sm" onClick={saveIdea} disabled={!idea.trim()}><Plus size={14} />Save idea</button>
      </div>
    </Sheet>
  );
}

/** "Journal": tüm bölümler, arama, son açılanlar, doka sabitleme, çıkış. */
function IndexSheet({ onClose, pins, setPins }: { onClose: () => void; pins: string[]; setPins: (p: string[]) => void }) {
  const loc = useLocation();
  const nav = useNavigate();
  const names = useNavNames(), fav = useFavorites(), [pick, setPick] = useState(false);
  function togglePin(m: string) {
    if (pins.includes(m)) { if (pins.length > 2) setPins(pins.filter((x) => x !== m)); return; }
    setPins([...pins, m].slice(-3));
  }
  return (
    <Sheet title="Contents" onClose={onClose} wide>
      <button type="button" className="cr-search" onClick={() => { onClose(); setTimeout(openSearch, 30); }}><Search size={18} /><span>Search</span></button>
      {pick && <p className="cr-pick">Touch the three you want in the bottom bar.</p>}
      {names.sections.map((s) => (
        <section key={s.id} className="cr-bol">
          {s.label && <h3 data-ui={DEFAULT_NAV_GROUPS.some((g) => g.label === s.label) || undefined}>{s.label}</h3>}
          <div className="cr-kar">
            {s.items.map((n) => {
              const it = names.by.get(n.match), I = it?.Icon ?? n.Icon, own = !!it && it.name !== n.label, pinned = pins.includes(n.match);
              const inside = <>{it?.iconName ? <span className="cr-gem sm"><I size={24} strokeWidth={1.7} /></span> : <Sign name={bolumOf(n.to).isaret} size={40} />}<b data-ui={own ? undefined : ''}>{own ? it!.name : n.label}</b>{pick && pinned && <Pin className="cr-pinned" size={14} fill="currentColor" aria-hidden="true" />}</>;
              return pick
                ? <button key={n.match} type="button" className={`cr-t${pinned ? ' on' : ''}`} aria-pressed={pinned} onClick={() => togglePin(n.match)}>{inside}</button>
                : <Link key={n.match} to={n.to} onClick={onClose} className={`cr-t${isActive(loc.pathname, n) ? ' on' : ''}`} aria-current={isActive(loc.pathname, n) ? 'page' : undefined}>{inside}</Link>;
            })}
          </div>
        </section>
      ))}
      {!pick && <details className="cr-dal"><summary>{fav.list.length ? 'Favorites & page tree' : 'Page tree'}</summary><QuickLinks onNavigate={onClose} compact /><SideTree onNavigate={onClose} compact /></details>}
      <div className="cr-son">
        <button type="button" className={`btn ${pick ? 'btn-primary' : 'btn-glass'} btn-sm`} onClick={() => setPick(!pick)}><Pin size={14} />{pick ? 'Done' : 'Choose the bottom bar'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => supabase.auth.signOut().then(() => nav('/'))}><LogOut size={14} />Sign out</button>
      </div>
    </Sheet>
  );
}

/** Mobil kristal dok: 3 sabit bölüm + ortada "New" mücevheri + "Journal". */
export function Dock() {
  const loc = useLocation();
  const [pins, setPins] = useDockPins();
  const [sheet, setSheet] = useState<'' | 'new' | 'index'>('');
  const names = useNavNames();
  const { renk } = bolumOf(loc.pathname);
  useEffect(() => { setSheet(''); }, [loc.pathname]);
  useEffect(() => {
    const open = (e: Event) => setSheet((e as CustomEvent<'new' | 'index'>).detail);
    document.addEventListener('cr-sheet', open);
    return () => document.removeEventListener('cr-sheet', open);
  }, []);
  const items = pins.map((m) => NAV.find((n) => n.match === m)!).filter(Boolean).slice(0, 3);
  const y0 = useRef<number | null>(null);
  const cell = (n: NavItem) => { const it = names.by.get(n.match); return (
    <Link key={n.match} to={n.to} className={isActive(loc.pathname, n) ? 'active' : ''} aria-current={isActive(loc.pathname, n) ? 'page' : undefined}><Sign name={bolumOf(n.to).isaret} size={30} /><span className="tx" data-ui={it && it.name !== n.label ? undefined : ''}>{it && it.name !== n.label ? it.name : n.short}</span></Link>
  ); };
  const inIndex = !items.some((n) => isActive(loc.pathname, n)) && NAV.some((n) => isActive(loc.pathname, n));
  return (
    <>
      <nav className="cr-dock" data-r={renk} aria-label="Bottom menu"
        onTouchStart={(e) => { y0.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { if (y0.current != null && y0.current - e.changedTouches[0].clientY > 40) setSheet('index'); y0.current = null; }}>
        <GlassLayer />
        {items.slice(0, 2).map(cell)}
        <button type="button" className="btn btn-primary cr-new" onClick={() => setSheet('new')} aria-label="Add to journal"><PencilLine size={22} strokeWidth={2.1} /><span className="tx" data-ui>Write</span></button>
        {items.slice(2).map(cell)}
        <button type="button" data-g="none" className={inIndex ? 'active' : ''} onClick={() => setSheet('index')} aria-label="Contents: all sections"><Sign name="hepsi" size={30} /><span className="tx" data-ui>All</span></button>
      </nav>
      {sheet === 'new' && <CreateSheet onClose={() => setSheet('')} />}
      {sheet === 'index' && <IndexSheet onClose={() => setSheet('')} pins={pins} setPins={setPins} />}
    </>
  );
}
