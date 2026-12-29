// Drawing on a page: pen, brush (real flowing paint), highlighter, eraser, stickers and framed photos, with mouse, finger or pen pressure.
// The line grows calm under the hand; held still at its end, a shape grows clean (sekil.ts). In moving mode a whole drawing is pulled, made bigger or deleted.
// Kept as one `drawing` block of the page ({ ink: true, strokes, w, h }), so older versions of the journal can still open it.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MoveDiagonal2, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useFiles, usePageBlocks } from '../lib/data';
import { Thumb } from '../components/Media';
import { kapandiSay } from '../components/Acilir';
import type { PageBlock } from '../lib/types';
import { GlassLayer, Paint, Sign } from './parts';
import { hot } from './engine';
import { brush as brushSound, play } from './sound';
import { ANA, nearRenk, type Renk } from './pal';
import type { Stroke } from './signs';
import { parcaUzak, sekil } from './sekil';

export type InkTool = 'text' | 'move' | 'pen' | 'brush' | 'mark' | 'erase';
export type Ink = { t?: 'pen' | 'brush' | 'mark' | 'sticker' | 'foto'; c: string; s: number; r?: Renk; n?: string; f?: string; z?: number; e?: boolean; p: [number, number, number][] };
export const INK_W = 1000;
const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PAIR: Partial<Record<Renk, Renk>> = { atolye: 'ev', is: 'insan', insan: 'is', beden: 'ev', ev: 'beden', ogren: 'gul', gul: 'ogren' };
const made = new WeakMap<Ink, Stroke>();
function paintOf(i: Ink): Stroke {
  let s = made.get(i); if (s) return s; const r = i.r ?? nearRenk(i.c); let pts = i.p.filter((p, k) => k === 0 || k === i.p.length - 1 || near(p, i.p[k - 1]) > 5); if (pts.length === 1) pts = [pts[0], [pts[0][0] + 5, pts[0][1] + 1, pts[0][2]], [pts[0][0] + 11, pts[0][1], pts[0][2]]];
  s = { p: pts.map((p) => [p[0], p[1], i.s * (0.45 + p[2] * 1.1)]), pal: [r, r, PAIR[r] ?? r], sabit: true, seed: (Math.round(pts[0][0] * 7 + pts[0][1]) % 40) + 1, shadow: 0.3, blur: 5, head: 5, tail: 14 }; made.set(i, s); return s;
}
/** the parts of a line that lie on the paper; whatever ran over the edge is not painted (the line itself is kept as it was) */
const cut = new WeakMap<Ink, Ink[]>();
function onPage(i: Ink, H = Infinity): Ink[] {
  if (i.t === 'sticker' || i.t === 'foto') return [i]; const m = Math.min(14, i.s * 0.5), ok = (q: number[]) => q[0] >= m && q[0] <= INK_W - m && q[1] >= m && q[1] <= H - m;
  if (i.p.every(ok)) return [i]; const old = H === Infinity ? cut.get(i) : null; if (old) return old;
  const out: Ink[] = []; let run: Ink['p'] = []; for (const q of i.p) { if (ok(q)) run.push(q); else if (run.length) { out.push({ ...i, p: run }); run = []; } } if (run.length) out.push({ ...i, p: run });
  if (H === Infinity) cut.set(i, out); return out;
}
const outs = new WeakMap<Ink, string>();
/** ink line that gets thicker under pressure */
function penPath(i: Ink): string {
  let d = outs.get(i); if (d) return d; const p = i.p.filter((q, k) => k === 0 || k === i.p.length - 1 || near(q, i.p[k - 1]) > 1.6);
  if (p.length < 2) { const [x, y] = p[0], r = i.s * 0.7; d = `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`; outs.set(i, d); return d; }
  const L: string[] = [], R: string[] = []; p.forEach((q, k) => { const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)], l = near(a, b) || 1, w = (i.s / 2) * (0.5 + q[2]) * Math.min(1, 0.35 + Math.min(k, p.length - 1 - k) * 0.25), nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w; L.push(`${(q[0] + nx).toFixed(1)},${(q[1] + ny).toFixed(1)}`); R.unshift(`${(q[0] - nx).toFixed(1)},${(q[1] - ny).toFixed(1)}`); });
  d = `M${L.join('L')}L${R.join('L')}Z`; outs.set(i, d); return d;
}
type Alan = [number, number, number, number];
const alanlar = new WeakMap<Ink, Alan>();
/** left, top, right, bottom of one drawn thing */
export function alan(i: Ink): Alan { let a = alanlar.get(i); if (a) return a; const m = i.z ? i.z / 2 : i.s / 2, x = i.p.map((q) => q[0]), y = i.p.map((q) => q[1]); a = [Math.min(...x) - m, Math.min(...y) - m, Math.max(...x) + m, Math.max(...y) + m]; alanlar.set(i, a); return a; }
const hepsi = (l: Ink[]): Alan => l.map(alan).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const cizgiMi = (i: Ink) => i.t !== 'sticker' && i.t !== 'foto';
/** the line under the finger, and every line that stands so near that it belongs to the same drawing */
function kume(list: Ink[], p: number[]): Ink[] {
  const l = list.filter(cizgiMi), ilk = [...l].reverse().find((i) => { const m = 12 + i.s * 0.6; return i.p.length === 1 ? near(i.p[0], p) < m : i.p.some((q, k) => k > 0 && parcaUzak(p, i.p[k - 1], q) < m); }); if (!ilk) return [];
  const out = new Set([ilk]); for (let n = -1; n !== out.size;) { n = out.size; for (const i of l) if (!out.has(i)) { const a = alan(i); if ([...out].some((o) => { const b = alan(o); return a[0] < b[2] + 16 && b[0] < a[2] + 16 && a[1] < b[3] + 16 && b[1] < a[3] + 16; })) out.add(i); } }
  return l.filter((i) => out.has(i));
}
/** moved by dx, dy and made k times as big, seen from its upper left corner */
const on = (v: number) => Math.round(v * 10) / 10;
const kaydir = (i: Ink, dx: number, dy: number, k = 1, x = 0, y = 0): Ink => ({ ...i, s: on(i.s * k), p: i.p.map((q) => [on(x + (q[0] - x) * k + dx), on(y + (q[1] - y) * k + dy), q[2]]) });
const line = (i: Ink) => 'M' + i.p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('L');

/** the ink of one page: loads, keeps history, saves by itself */
export function useInk(pageId: string | null, ensure: () => Promise<string>, /** called for every step she makes herself */ yeni?: () => void) {
  const q = usePageBlocks(pageId), qc = useQueryClient(), row = q.data?.find((b) => b.content.ink) ?? null;
  const [list, setL] = useState<Ink[]>([]); const cur = useRef<Ink[]>([]), past = useRef<Ink[][]>([]), next = useRef<Ink[][]>([]), surum = useRef(2), dirty = useRef(false), id = useRef<string | null>(null), timer = useRef(0), pid = useRef(pageId), height = useRef(600), [n, setN] = useState(0);
  const put = (l: Ink[]) => { cur.current = l; setL(l); };
  useEffect(() => { if (pid.current !== pageId && !(dirty.current && !pid.current)) { put([]); past.current = []; next.current = []; surum.current = 2; dirty.current = false; id.current = null; setN(0); } pid.current = pageId; }, [pageId]);
  useEffect(() => { if (dirty.current || !q.data) return; id.current = row?.id ?? null; surum.current = row ? row.content.v ?? 1 : 2; put((row?.content.strokes as Ink[] | undefined) ?? []); }, [row?.id, q.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useCallback(async () => {
    clearTimeout(timer.current); if (!dirty.current) return; const page = pid.current ?? (await ensure()); pid.current = page; id.current ??= crypto.randomUUID(); const strokes = cur.current;
    const kayit = { id: id.current, page_id: page, type: 'drawing' as const, position: 0, content: { ink: true, strokes, w: INK_W, h: Math.round(height.current), v: surum.current } };
    const { error } = await supabase.from('page_blocks').upsert(kayit, { onConflict: 'id' });
    if (error) throw error; if (strokes === cur.current) dirty.current = false;
    await qc.cancelQueries({ queryKey: ['blocks', page] }); if (qc.getQueryData(['blocks', page])) qc.setQueryData<PageBlock[]>(['blocks', page], (old) => [...(old ?? []).filter((b) => b.id !== kayit.id), { file_id: null, task_id: null, ref_page_id: null, ...kayit }]); else void qc.invalidateQueries({ queryKey: ['blocks', page] });
  }, [ensure, qc]);
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => { const f = () => { if (document.hidden) void saveRef.current().catch(() => undefined); }; document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f); void saveRef.current().catch(() => undefined); }; }, []);
  const later = () => { dirty.current = true; clearTimeout(timer.current); timer.current = window.setTimeout(() => void saveRef.current().catch((e) => console.error(e)), 900); };
  const change = (l: Ink[], keep = true) => { if (keep) { past.current.push(cur.current); next.current = []; if (past.current.length > 80) past.current.shift(); setN(past.current.length); yeni?.(); } put(l); later(); };
  const undo = () => { const p = past.current.pop(); if (!p) return; next.current.push(cur.current); setN(past.current.length); put(p); later(); play('undo'); };
  const redo = () => { const p = next.current.pop(); if (!p) return; past.current.push(cur.current); setN(past.current.length); put(p); later(); };
  return { list, change, undo, redo, canUndo: n > 0, height, /** drawn when the tools still lay on the paper */ eski: surum.current < 2 && list.length > 0 };
}

/** still view: the ink of a page, over whatever is written there */
function InkView({ list, live }: { list: Ink[]; live?: Ink | null }) {
  const box = useRef<HTMLDivElement>(null); const [size, setSize] = useState([1000, 600]);
  useEffect(() => { const el = box.current!, f = () => setSize([el.clientWidth || 1, el.clientHeight || 1]); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, []);
  const H = (size[1] / size[0]) * INK_W, all = useMemo(() => (live ? [...list, live] : list).flatMap((i) => (i === live ? onPage({ ...i, p: [...i.p] }, H) : onPage(i))), [list, live, H]); const paints = useMemo(() => all.filter((i) => (i.t ?? 'pen') === 'brush').map(paintOf), [list, live]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ink-v" ref={box}>
      {paints.length > 0 && <Paint strokes={paints} w={INK_W} h={H} style={{ position: 'absolute', inset: 0 }} />}
      <svg viewBox={`0 0 ${INK_W} ${H}`} aria-hidden="true">{all.map((i, k) => (i.t === 'mark' ? <path key={k} d={line(i)} fill="none" stroke={i.c} strokeWidth={i.s} strokeLinecap="round" strokeLinejoin="round" opacity=".42" style={{ mixBlendMode: 'multiply' }} /> : !i.t || i.t === 'pen' ? <path key={k} d={penPath(i)} fill={i.c} /> : null))}</svg>
    </div>
  );
}
function Fotolu({ f }: { f?: string }) { const r = useFiles().data?.find((x) => x.id === f); return <span className="cerceve ink-foto" data-g="frame">{r && <Thumb file={r} />}</span>; }

export function InkBoard({ ink, tool, renk, size, children }: { ink: ReturnType<typeof useInk>; tool: InkTool; renk: Renk; size: number; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), cur = useRef<Ink | null>(null), raf = useRef(0), penSeen = useRef(false), fingers = useRef(new Set<number>()), rub = useRef<number>(0), two = useRef<{ id: number; y: number } | null>(null), dur = useRef(0), dondu = useRef(false);
  const [live, setLive] = useState<Ink | null>(null), [sel, setSel] = useState<Ink[]>([]), [penOnly, setPenOnly] = useState(false), [el, setEl] = useState<{ dx: number; dy: number; k: number } | null>(null);
  const ciziyor = tool !== 'text' && tool !== 'move';
  const at = (x: number, y: number, pr: number): [number, number, number] => { const r = box.current!.getBoundingClientRect(), k = INK_W / r.width; ink.height.current = r.height * k; return [Math.round((x - r.left) * k * 10) / 10, Math.round((y - r.top) * k * 10) / 10, Math.round(pr * 100) / 100]; };
  const pr = (e: PointerEvent) => (e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5);
  const show = () => { raf.current ||= requestAnimationFrame(() => { raf.current = 0; setLive(cur.current ? { ...cur.current } : null); hot(120); }); };
  // one pass of the rubber is one step back
  const erase = (p: number[]) => { const l = ink.list.filter((i) => !cizgiMi(i) || !(i.p.length === 1 ? near(i.p[0], p) < 14 + i.s * 0.6 : i.p.some((q, k) => k > 0 && parcaUzak(p, i.p[k - 1], q) < 12 + i.s * 0.6))); if (l.length !== ink.list.length) { play('remove'); ink.change(l, rub.current++ === 0); } };
  const bekle = () => { clearTimeout(dur.current); dur.current = window.setTimeout(() => { const s = cur.current, t = s && sekil(s.p); if (!s || !t || s.t === 'mark' && t.ad !== 'line') return; s.p = t.p; dondu.current = true; play('drop'); show(); }, 520); };
  function down(e: RPE<HTMLDivElement>) {
    if (e.button > 0 || !ciziyor) return; if (e.pointerType === 'pen' && !penSeen.current) { penSeen.current = true; setPenOnly(true); }
    if (e.pointerType === 'touch') { fingers.current.add(e.pointerId); if (penSeen.current) return; if (fingers.current.size > 1) { cur.current = null; rub.current = 0; clearTimeout(dur.current); two.current = { id: e.pointerId, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); show(); return; } }
    e.currentTarget.setPointerCapture(e.pointerId); const p = at(e.clientX, e.clientY, pr(e.nativeEvent)); setSel([]); dondu.current = false;
    if (tool === 'erase') { rub.current = 0; cur.current = null; silgi.current = true; erase(p); return; }
    const mul = tool === 'pen' ? 0.42 : tool === 'mark' ? 2.6 : 1.5; cur.current = { t: tool as Ink['t'], c: tool === 'mark' ? ANA[renk] : renk === 'gece' ? '#241d33' : ANA[renk], r: renk, s: Math.round(size * mul * 10) / 10, p: [p] }; if (tool === 'brush') brushSound(); show(); bekle();
  }
  const silgi = useRef(false), ham = useRef<[number, number, number] | null>(null);
  function move(e: RPE<HTMLDivElement>) {
    // two fingers: the page scrolls, nothing is painted
    if (two.current) { if (two.current.id === e.pointerId) { const sc = box.current!.closest('.cb-scroll'); if (sc) sc.scrollTop -= e.clientY - two.current.y; two.current.y = e.clientY; } return; }
    if (silgi.current && tool === 'erase') { erase(at(e.clientX, e.clientY, 0.5)); return; } const s = cur.current; if (!s || dondu.current) return; const n = e.nativeEvent as PointerEvent;
    // the line follows the hand a little behind it: a trembling mouse draws a calm line, a pen stays almost exact
    const all = n.getCoalescedEvents?.() ?? [], f = n.pointerType === 'pen' ? 0.8 : 0.45; for (const v of all.length ? all : [n]) { const q = at(v.clientX, v.clientY, pr(v)), l = s.p[s.p.length - 1]; if (ham.current && near(ham.current, q) > 3) bekle(); else if (!ham.current) bekle(); ham.current = q; if (near(q, l) < 0.6) continue; s.p.push([Math.round((l[0] + (q[0] - l[0]) * f) * 10) / 10, Math.round((l[1] + (q[1] - l[1]) * f) * 10) / 10, Math.round((l[2] + (q[2] - l[2]) * 0.6) * 100) / 100]); } show();
  }
  function up(e: RPE<HTMLDivElement>) {
    fingers.current.delete(e.pointerId); silgi.current = false; clearTimeout(dur.current); const s = cur.current; cur.current = null;
    if (s) { if (!dondu.current && ham.current && near(ham.current, s.p[s.p.length - 1]) > 1) s.p.push(ham.current); const r = box.current!.getBoundingClientRect(), kept = onPage({ ...s }, r.height * (INK_W / r.width)); if (kept.length) ink.change([...ink.list, ...kept]); setLive(null); }
    ham.current = null; if (fingers.current.size < 2) two.current = null;
  }
  const tutan = useRef(false);
  // a pen draws, fingers keep scrolling the page
  useEffect(() => { const el = box.current!; const f = (e: TouchEvent) => { const t = e.touches[0] as Touch & { touchType?: string }; if (ciziyor && e.cancelable && (t?.touchType === 'stylus' || cur.current)) e.preventDefault(); if (tutan.current && e.cancelable) e.preventDefault(); }; el.addEventListener('touchmove', f, { passive: false }); el.addEventListener('touchstart', f, { passive: false }); return () => { el.removeEventListener('touchmove', f); el.removeEventListener('touchstart', f); }; }, [ciziyor]);
  const sil = () => { ink.change(ink.list.filter((i) => !sel.includes(i))); setSel([]); play('remove'); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,[contenteditable="true"]')) return; if (sel.length && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); sil(); } if (sel.length && e.key === 'Escape') setSel([]); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  useEffect(() => { if (ciziyor) setSel([]); }, [ciziyor]);
  useEffect(() => { setSel((s) => (s.every((i) => ink.list.includes(i)) ? s : [])); }, [ink.list]);
  /** pulls what is chosen (photo, sticker or a whole drawing); `boy`: its corner, so it grows */
  function cek(e: RPE<HTMLElement>, l: Ink[], boy = false) {
    if (e.button > 0) return; e.stopPropagation(); e.preventDefault(); tutan.current = true; (document.activeElement as HTMLElement | null)?.blur?.(); const x0 = e.clientX, y0 = e.clientY, pid = e.pointerId, k = INK_W / box.current!.getBoundingClientRect().width, a = hepsi(l), en = a[2] - a[0], H = box.current!.getBoundingClientRect().height * k; let d = { dx: 0, dy: 0, k: 1 }, f = 0; setSel(l);
    // a second finger makes it bigger or smaller, round its middle
    let iki: { id: number; x: number; y: number; ilk: number; k: number } | null = null, xs = x0, ys = y0; const boyH = a[3] - a[1];
    const ikinci = (v: PointerEvent) => { if (v.pointerType !== 'touch' || v.pointerId === pid || iki) return; v.preventDefault(); v.stopPropagation(); iki = { id: v.pointerId, x: v.clientX, y: v.clientY, ilk: Math.max(30, Math.hypot(v.clientX - xs, v.clientY - ys)), k: d.k }; };
    const mv = (v: PointerEvent) => {
      if (v.pointerId === pid) { xs = v.clientX; ys = v.clientY; } else if (iki && v.pointerId === iki.id) { iki.x = v.clientX; iki.y = v.clientY; } else return;
      if (iki) { v.preventDefault(); const b = Math.max(50 / en, Math.min(INK_W / en, iki.k * Math.hypot(iki.x - xs, iki.y - ys) / iki.ilk)), gx = (xs - x0) * k - (en * (b - 1)) / 2, gy = (ys - y0) * k - (boyH * (b - 1)) / 2; d = { k: b, dx: Math.max(-a[0], Math.min(INK_W - a[0] - en * b, gx)), dy: Math.max(-a[1], gy) }; f ||= requestAnimationFrame(() => { f = 0; setEl(d); hot(160); }); return; }
      v.preventDefault(); const dx = (v.clientX - x0) * k, dy = (v.clientY - y0) * k;
      d = boy ? { dx: 0, dy: 0, k: Math.max(50 / en, Math.min((INK_W - a[0]) / en, 1 + (dx + dy) / 2 / en * 1.4)) } : { dx: Math.max(-a[0], Math.min(INK_W - a[2], dx)), dy: Math.max(-a[1], Math.min(Math.max(H - a[3], 0) + 400, dy)), k: 1 };
      f ||= requestAnimationFrame(() => { f = 0; setEl(d); hot(160); });
    };
    const end = (v: PointerEvent) => {
      if (v.pointerId !== pid && v.pointerId !== iki?.id) return; tutan.current = false; removeEventListener('pointerdown', ikinci, true); removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); cancelAnimationFrame(f); setEl(null); hot(300);
      if (v.type === 'pointercancel' || (Math.hypot(d.dx, d.dy) < 3 && Math.abs(d.k - 1) < 0.01)) return; const yeni = new Map(l.map((i) => [i, gorun(i, d, a)])); ink.change(ink.list.map((i) => yeni.get(i) ?? i)); setSel([...yeni.values()]); play('drop');
    };
    addEventListener('pointerdown', ikinci, true); addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  const gorun = (i: Ink, d: { dx: number; dy: number; k: number }, a: Alan): Ink => { const n = kaydir(i, d.dx, d.dy, d.k, a[0], a[1]); return i.z ? { ...n, s: i.s, z: Math.round(i.z * d.k) } : n; };
  const list = useMemo(() => { if (!el || !sel.length) return ink.list; const a = hepsi(sel); return ink.list.map((i) => (sel.includes(i) ? gorun(i, el, a) : i)); }, [ink.list, el, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const cizgiler = useMemo(() => list.filter(cizgiMi), [list]);
  // a sticker that lies on a coloured note or a picture needs glass of its own above it, or it would be painted under them
  const [uste, setUste] = useState('');
  useEffect(() => {
    const b = box.current!, alt = [...b.querySelectorAll('.block-body[data-bg], .block-body :is(img, video, .cerceve, .card)')].map((e) => e.getBoundingClientRect());
    const y = !alt.length ? '' : [...b.querySelectorAll('.ink-it')].map((e) => { const r = e.getBoundingClientRect(); return alt.some((q) => q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) ? '1' : '0'; }).join(''); if (y !== uste) setUste(y);
  });
  let sira = -1;
  const deep = Math.max(0, ...ink.list.map((i) => alan(i)[3])), secili = el ? list.filter((_, n) => sel.includes(ink.list[n])) : sel, cer = secili.length ? hepsi(secili) : null;
  return (
    <div className={`ink-b t-${tool}${ciziyor ? ' t-ciz' : ''}`} ref={box} style={{ '--ink-h': deep } as React.CSSProperties} onPointerDownCapture={(e) => {
      const t = e.target as HTMLElement; if (t.closest('.ink-it, .ink-sec')) return;
      if (tool === 'move' && !e.button && !t.closest('.boy, .tut')) { const l = kume(ink.list, at(e.clientX, e.clientY, 0.5)); if (l.length) { cek(e, l); return; } } if (sel.length) { setSel([]); if (tool === 'text') kapandiSay(); /* this touch only lets the sticker go, it writes nothing */ }
    }}>
      <InkView list={cizgiler} live={live} />
      {children}
      <div className="ink-yuz" style={{ touchAction: penOnly ? 'pan-x pan-y pinch-zoom' : 'none' }} hidden={!ciziyor} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Drawing canvas" />
      {list.map((it, k) => !cizgiMi(it) && (
        <span key={k} className="ink-it" style={{ left: `${it.p[0][0] / 10}%`, top: `calc(${it.p[0][1]} * var(--iu))`, width: `${(it.z ?? 100) / 10}%` }} onPointerDown={(e) => cek(e, [ink.list[k]])} tabIndex={0} role="button" aria-label={it.t === 'foto' ? 'Photo' : 'Sticker'} onFocus={() => setSel([ink.list[k]])}>{uste[++sira] === '1' && <GlassLayer />}
          {it.t === 'foto' ? <Fotolu f={it.f} /> : <Sign name={it.n ?? 'bugun'} size={'100%' as unknown as number} />}
        </span>
      ))}
      {cer && <div className={`ink-sec${el ? ' elde' : ''}`} data-alt={cer[1] < 70 ? 1 : undefined} style={{ left: `${cer[0] / 10}%`, top: `calc(${cer[1]} * var(--iu))`, width: `${(cer[2] - cer[0]) / 10}%`, height: `calc(${cer[3] - cer[1]} * var(--iu))` }} onPointerDown={(e) => cek(e, sel)}>
        <button type="button" className="ink-at" aria-label="Delete" title="Delete" onPointerDown={(e) => e.stopPropagation()} onClick={sil}><Trash2 size={16} /></button>
        <button type="button" className="boy" aria-label="Pull to make it bigger or smaller" title="Pull to make it bigger or smaller" onPointerDown={(e) => cek(e, sel, true)}><MoveDiagonal2 size={16} /></button>
      </div>}
    </div>
  );
}
/** small still view of a page's ink for other screens (day, pages) */
export function InkPreview({ pageId }: { pageId: string }) {
  const row = usePageBlocks(pageId).data?.find((b) => b.content.ink), list = (row?.content.strokes as Ink[] | undefined) ?? [];
  if (!list.length) return null; const deep = Math.max(120, ...list.flatMap((i) => i.p.map((q) => q[1] + 30)));
  return <div className="ink-b ink-on" style={{ aspectRatio: `${INK_W} / ${deep}` }}><InkView list={list} />{list.filter((i) => !cizgiMi(i)).map((it, k) => <span key={k} className="ink-it" style={{ left: `${it.p[0][0] / 10}%`, top: `calc(${it.p[0][1]} * var(--iu))`, width: `${(it.z ?? 100) / 10}%` }}>{it.t === 'foto' ? <Fotolu f={it.f} /> : <Sign name={it.n ?? 'bugun'} size={'100%' as unknown as number} />}</span>)}</div>;
}
