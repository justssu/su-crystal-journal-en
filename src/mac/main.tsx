// Desktop tools for the Mac: today's stroke, the month's painting, tasks, a question, catching a thought.
// The same live glass and paint as the journal; each tool is its own small window (mac/Sources/App.swift). `?giris` is the sign-in window.
import { KayitHost } from '../su19/ses/SesKaydi';
import { StrictMode, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { LogIn, Shuffle } from 'lucide-react';
import '../styles/layout.css';
import '../su19/su19.css';
import './mac.css';
import { drawNow, freeze, hot, installEngine, setDark, setGround, setEgim, setPageRenk, setSaydam, setSeed, setSharp, setYerim } from '../su19/engine';
import { defaultGround, siyahGround } from '../su19/ground';
import { installSounds } from '../su19/sound';
import { GlassLayer, Tablo } from '../su19/parts';
import { monthKind, monthPaint, monthSeed, renkOfTask, renkOfText } from '../su19/life';
import type { Renk } from '../su19/pal';
import { QUESTIONS } from '../su19/questions';
import { Pencere } from '../su19/SanatPencere';
import { camDur } from '../su19/pencereCam';
import { useEser } from '../su19/Eser';
import { useDil } from '../su19/dil';
import { Yakala } from './Yakala';
import { Isler, rayDur, ustune } from './Isler';
import { ToastProvider } from '../components/ui';
import { useCalendarRange, useProjects, useRealtime, useTasks } from '../lib/data';
import { dayKeyOf, daysBetween, daysInMonth, minutesOf, todayKey } from '../lib/dates';
import { getLang, setLang, startI18n } from '../lib/i18n';
import { OPEN_STATUSES } from '../lib/types';
import { supabase } from '../lib/supabase';
import Login from '../pages/Login';

type Msg = { t: string; [k: string]: unknown };
const post = (m: Msg) => (window as unknown as { webkit?: { messageHandlers?: { su?: { postMessage(m: Msg): void } } } }).webkit?.messageHandlers?.su?.postMessage(m);
const q = new URLSearchParams(location.search), kind = q.get('a') ?? 'gun', door = q.has('giris'), wl = q.get('l');
if (wl && !localStorage.getItem('su-lang')) setLang(wl === 'tr' ? 'tr' : 'en');
document.documentElement.classList.toggle('arac', !door);
installEngine(); installSounds(); startI18n(); setGround(door ? defaultGround() : siyahGround()); if (!door) {
  // words are light in every tool; until the desktop picture arrives (or when its file is gone) the glass is simply see-through, never black
  document.documentElement.classList.add('gece'); setDark(true); setSaydam(true); setSeed({ gun: 3, ay: 8, isler: 14, soru: 21, yakala: 30 }[kind] ?? 0); setSharp(2);
  const [x, y] = ({ gun: [34, 34], ay: [410, 116], isler: [34, 212], soru: [410, 699], yakala: [34, 626] } as Record<string, number[]>)[kind] ?? [0, 0]; setYerim((x - 48) / screen.width, (y - 15) / screen.height, innerWidth / screen.width, innerHeight / screen.height); }

/** what lies under this window on the desktop, so the glass bends the real picture behind it */
const W = window as unknown as { suGround?: (src: string, x: number, y: number, w: number, h: number) => void; suRest?: (v: boolean) => void; suEgim?: (x: number, y: number) => void };
let wall: { src: string; im: HTMLImageElement } | null = null, asked = 0;
W.suGround = (src, x, y, w, h) => {
  setYerim(x, y, w, h);
  const n = ++asked; const cut = (im: HTMLImageElement) => { if (n !== asked) return; const c = document.createElement('canvas'), k = Math.min(1, 1500 / Math.max(w, h) / (im.naturalWidth || 1)) * im.naturalWidth; c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k * (im.naturalHeight / im.naturalWidth))); c.dataset.duz = '1'; c.getContext('2d')!.drawImage(im, x * im.naturalWidth, y * im.naturalHeight, w * im.naturalWidth, h * im.naturalHeight, 0, 0, c.width, c.height); setGround(c); setSaydam(false); hot(300); };
  if (wall?.src === src) return cut(wall.im); const im = new Image(); im.onload = () => { wall = { src, im }; cut(im); }; im.src = src;
};
/** where the pointer is, seen from this tool: the block of glass leans a little towards it */
W.suEgim = (x, y) => { setEgim(x, y); if (kind === 'isler') ustune(x, y); };
W.suRest = (v) => { camDur(v); rayDur(v); freeze(v); if (!v) drawNow(); };

const client = new QueryClient({ defaultOptions: { queries: { refetchInterval: 120_000, refetchOnWindowFocus: true, staleTime: 30_000, retry: 1 } } });
/** the clock of a tool: new minute, new stroke */
function useNow() { const [n, set] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => set(new Date()), 30_000); return () => clearInterval(t); }, []); return n; }

function Gun() {
  const L = useDil(), today = todayKey(), now = useNow(), m = minutesOf(now.toISOString()), cal = useCalendarRange(today, today), tasks = useTasks(), projects = useProjects(), all = tasks.data ?? [];
  const list = useMemo(() => [...(cal.data?.events ?? []).filter((e) => !e.all_day && dayKeyOf(e.starts_at) === today).map((e) => ({ id: e.id, t: e.title, a: minutesOf(e.starts_at), b: minutesOf(e.ends_at), r: (renkOfText(e.title) ?? 'insan') as Renk })), ...all.filter((t) => t.starts_at && dayKeyOf(t.starts_at) === today).map((t) => ({ id: t.id, t: t.title, a: minutesOf(t.starts_at!), b: t.ends_at ? minutesOf(t.ends_at) : minutesOf(t.starts_at!) + 60, r: renkOfTask(t, projects.data) }))].sort((x, y) => x.a - y.a), [cal.data, all, projects.data, today]);
  const cur = list.find((x) => x.a <= m && x.b > m), next = list.find((x) => x.a > m), left = all.filter((t) => OPEN_STATUSES.includes(t.status) && t.due_date && t.due_date <= today).length;
  const h = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}.${String(n % 60).padStart(2, '0')}`;
  const g = new Date(), ayAd = g.toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-GB', { month: 'long' }), gunAd = g.toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-GB', { weekday: 'long' });
  return <section className="pn pn-gun"><div className="pn-cam" data-g="blok">
    <strong className="pn-no no-i18n">{g.getDate()}</strong><div className="pn-ad no-i18n"><b>{gunAd}</b><span>{ayAd}</span></div><span className="pn-kal no-i18n" data-g="tas" role="img" aria-label={L(`${left} tasks left`, `${left} iş kaldı`)}><b>{left}</b><small>{L('left', 'iş')}</small></span>
    <p className="pn-s no-i18n">{cur ? L(`Now: ${cur.t}, until ${h(cur.b)}`, `Şimdi: ${cur.t}, ${h(cur.b)}’a kadar`) : next ? `${h(next.a)}  ${next.t}` : L('The day is yours', 'Gün senin')}</p></div></section>;
}
/** her own artworks, one after another, with their names */
function Ay() {
  const L = useDil(), { n, next, another } = useEser(45);
  if (!n) return <AyTablo />;
  return <section className="pn pn-ay"><Pencere src={n.full ?? n.thumb} next={next?.full ?? next?.thumb} seed={5} label={n.name} /><div className="pn-lev" data-g="cubuk"><b className="no-i18n" key={n.name}>{n.name}</b><button type="button" className="pn-d" data-g="krom" title={L('Another picture', 'Başka eser')} aria-label={L('Another picture', 'Başka eser')} onClick={another}><Shuffle size={17} strokeWidth={2.4} /></button></div><GlassLayer /></section>;
}
function AyTablo() {
  const L = useDil(), today = todayKey(), ym = today.slice(0, 7), y = Number(ym.slice(0, 4)), mi = Number(ym.slice(5)) - 1, tasks = useTasks(), projects = useProjects(), p = useMemo(() => monthPaint(ym, tasks.data ?? [], projects.data), [ym, tasks.data, projects.data]), left = daysInMonth(y, mi) - Number(today.slice(8)), ad = new Date(y, mi, 1).toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-GB', { month: 'long' });
  return <section className="pn-cam ar-ay" data-g="blok"><div className="ay-r"><Tablo kind={monthKind(ym)} seed={monthSeed(ym)} n={12 + p.days * 2} mix={p.mix} w={180} h={150} clip={0} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} label={ad} /></div><b className="no-i18n">{ad}, {left ? L(`${left} days left`, `${left} gün kaldı`) : L('last day', 'son gün')}</b></section>;
}
/** the short list of today: four small tasks. A finished one stays in its place, crossed out, until the day ends or she asks for new ones */
function Soru() { useNow(); return <section className="pn pn-so"><div className="pn-cam" data-g="blok"><b className="pn-b">A question from today</b><p>{QUESTIONS[Math.abs(daysBetween('2026-01-01', todayKey())) % QUESTIONS.length]}</p></div></section>; }
const Yaz = () => <Yakala post={post} kisayol={q.get('k') || '⌃⌥ Boşluk'} />;
const TOOLS: Record<string, [() => ReactNode, Renk]> = { gun: [Gun, 'atolye'], ay: [Ay, 'ogren'], isler: [Isler, 'is'], soru: [Soru, 'insan'], yakala: [Yaz, 'gul'] };
function Connect() { return <section className="pn-cam ar-gir" data-g="blok"><p>Sign in once, and your own day flows here.</p><button type="button" className="btn btn-primary" onClick={() => post({ t: 'giris' })}><LogIn size={15} />Sign in</button></section>; }

function App() {
  const [s, setS] = useState<Session | null | undefined>(undefined);
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setS(data.session)); const { data } = supabase.auth.onAuthStateChange((e, n) => { setS(n); if (door && e === 'SIGNED_IN') post({ t: 'girildi' }); }); return () => data.subscription.unsubscribe(); }, []);
  useRealtime(!!s && !door, 'tasks,events,projects'); // a tick on the phone or in the journal is here at once
  const [Tool, renk] = TOOLS[kind] ?? TOOLS.gun; useEffect(() => { setPageRenk(renk); document.documentElement.dataset.renk = renk; }, [renk]);
  // the whole tool is its own handle: hold any empty part and carry it
  useEffect(() => { if (door) return; let on = false; const free = (e: PointerEvent) => e.button === 0 && !(e.target as Element).closest('button, input, textarea, a'); const d = (e: PointerEvent) => { if (!free(e)) return; on = true; (e.target as Element).setPointerCapture?.(e.pointerId); post({ t: 'tut' }); }, m = () => { if (on) post({ t: 'tasi' }); }, u = () => { if (on) { on = false; post({ t: 'birakti' }); } }; addEventListener('pointerdown', d); addEventListener('pointermove', m); addEventListener('pointerup', u); return () => { removeEventListener('pointerdown', d); removeEventListener('pointermove', m); removeEventListener('pointerup', u); }; }, []);
  if (door) return <Login />;
  return <div className="ar">{!(s && kind === 'ay') && <GlassLayer />}{s === undefined ? null : s || kind === 'soru' ? <Tool /> : <Connect />}{s && kind === 'yakala' && <KayitHost uid={s.user.id} kucuk />}</div>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={client}><MemoryRouter><ToastProvider><App /></ToastProvider></MemoryRouter></QueryClientProvider></StrictMode>);
post({ t: 'hazir' });
