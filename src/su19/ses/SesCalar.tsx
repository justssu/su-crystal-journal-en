// A recording on the page: a bar of clear glass with a chrome button, the shape of the sound, its length, and a way to delete it (with Undo).
// Nothing moves here until it plays.
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { CloudUpload, Pause, Play, Trash2 } from 'lucide-react';
import { onLang, t } from '../../lib/i18n';
import { useToast } from '../../components/ui';
import { useRemove } from '../../components/useRemove';
import { useSignedUrl } from '../../lib/data';
import type { FileRec } from '../../lib/types';
import { mik } from '../mikrofon';
import { dalgaCoz, dalgaOku, dalgaYaz, gonder, sesGeri, sesSil, useBekleyen, useSesler, useYerel, type Hedef, type Ses, type EkTur } from './depo';

export const sureYaz = (s: number) => { const n = Math.max(0, Math.round(s)); return `${Math.floor(n / 60)}.${String(n % 60).padStart(2, '0')}`; };
/** app words inside a page of her own (where the walking translator does not go) */
export function useSoz() { const [, f] = useReducer((n: number) => n + 1, 0); useEffect(() => onLang(f), []); return t; }
let calan: HTMLAudioElement | null = null;
/** only one sound at a time, and none while the microphone is open */
export const sesSustur = () => { calan?.pause(); };
if (typeof window !== 'undefined') addEventListener('su-mik', sesSustur);

function Dalga({ d }: { d: string }) {
  const p = useMemo(() => { const v = d || '6'.repeat(48); return Array.from({ length: 32 }, (_, i) => { const h = 1 + (Math.max(...Array.from(v.slice(Math.floor(i * 1.5), Math.floor(i * 1.5) + 2), (c) => parseInt(c, 36))) / 35) * 12; return `M${i * 6 + 3} ${(14 - h).toFixed(1)}V${(14 + h).toFixed(1)}`; }).join(''); }, [d]);
  return <svg viewBox="0 0 192 28" preserveAspectRatio="none" aria-hidden="true"><path d={p} vectorEffect="non-scaling-stroke" /></svg>;
}
function Calar({ src, id, sure, dalga, ad, onSil, bekler, buyuk, g = 'pip' }: { src?: string; id?: string; sure?: number; dalga?: string; ad: string; onSil?: () => void; bekler?: boolean; buyuk?: boolean; g?: string }) {
  const L = useSoz(), kayit = id ? dalgaOku(id) : undefined, [bil, setBil] = useState<[number, string]>([sure ?? kayit?.[0] ?? 0, dalga ?? kayit?.[1] ?? '']), [on, setOn] = useState(false), kutu = useRef<HTMLDivElement>(null), ses = useRef<HTMLAudioElement | null>(null), zaman = useRef<HTMLSpanElement>(null), toast = useToast(), tam = bil[0];
  const uz = useRef(tam); uz.current = tam || uz.current;
  const goster = (t: number) => { const u = uz.current; kutu.current?.style.setProperty('--c', String(u ? Math.min(1, t / u) : 0)); if (zaman.current) zaman.current.textContent = t > 0 ? sureYaz(t) : u ? sureYaz(u) : '–'; };
  useEffect(() => { goster(ses.current?.currentTime ?? 0); });
  useEffect(() => () => { ses.current?.pause(); ses.current?.removeAttribute('src'); ses.current = null; }, [src]);
  // a sound made on another device: its length is asked once, when it comes into view
  useEffect(() => { if (tam || !src || !kutu.current) return; const o = new IntersectionObserver((l) => { if (!l.some((x) => x.isIntersecting)) return; o.disconnect(); const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => { if (Number.isFinite(a.duration)) setBil((b) => [a.duration, b[1]]); }; a.src = src; }); o.observe(kutu.current); return () => o.disconnect(); }, [src, tam]);
  function al(): HTMLAudioElement {
    if (ses.current) return ses.current; const a = new Audio(src); ses.current = a; let raf = 0; const say = () => { goster(a.currentTime); raf = requestAnimationFrame(say); };
    a.onplay = () => { setOn(true); cancelAnimationFrame(raf); raf = requestAnimationFrame(say); }; a.onpause = () => { setOn(false); cancelAnimationFrame(raf); }; a.onended = () => { a.currentTime = 0; goster(0); };
    a.onloadedmetadata = () => { if (Number.isFinite(a.duration) && !uz.current) setBil((b) => [a.duration, b[1]]); }; return a;
  }
  async function cal() {
    if (!src) return; const a = al(); if (!a.paused) return a.pause(); if (mik.kayit) return; if (calan !== a) calan?.pause(); calan = a;
    try { await a.play(); } catch (x) { if ((x as Error).name !== 'AbortError') { ses.current = null; toast.fail(new Error('It could not be played just now. Are you online?')); } return; }
    if (id && !bil[1]) void dalgaCoz(src).then((d) => { if (d) { dalgaYaz(id, d[0], d[1]); setBil(d); } });
  }
  function git(e: MouseEvent<HTMLButtonElement>) { if (!src || !uz.current) return; const r = e.currentTarget.getBoundingClientRect(), a = al(); if (!e.detail) return void cal(); a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * uz.current; goster(a.currentTime); if (a.paused) void cal(); }
  return (
    <div ref={kutu} className={`kyt${buyuk ? ' buyuk' : ''}`} data-g={g} role="group" aria-label={ad} data-calar={on || undefined} style={{ '--c': 0 } as CSSProperties} onClick={(e) => { e.stopPropagation(); e.preventDefault(); }} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="btn icon-btn krom ses-cal" data-snd="none" disabled={!src} aria-label={L(on ? 'Pause' : 'Listen')} title={L(on ? 'Pause' : 'Listen')} onClick={() => void cal()}>{on ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button>
      <button type="button" className="ses-d" data-snd="none" aria-label={L('Go to a place in the recording')} onClick={git}><Dalga d={bil[1]} /><Dalga d={bil[1]} /></button>
      <span ref={zaman} className="ses-z no-i18n">{tam ? sureYaz(tam) : '–'}</span>
      {bekler && <button type="button" className="ses-s" aria-label={L('Waiting to be sent. Try now')} title={L('Waiting to be sent. Try now')} onClick={() => void gonder()}><CloudUpload size={18} /></button>}
      {onSil && <button type="button" className="ses-s" data-snd="none" aria-label={L('Delete the recording')} title={L('Delete the recording')} onClick={() => { ses.current?.pause(); onSil(); }}><Trash2 size={18} /></button>}
    </div>
  );
}
/** a sound from her files */
export function DosyaCalar({ file, onSil, sil = true, g }: { file: FileRec; onSil?: () => void; sil?: boolean; g?: string }) { const u = useSignedUrl(file.storage_path), at = useRemove(); return <Calar key={file.id} src={u.data} id={file.id} ad={file.title} g={g} onSil={onSil ?? (sil ? () => void at('files', file.id, 'Recording deleted') : undefined)} />; }
/** a sound that is still only on this device */
export function YerelCalar({ s, onSil, buyuk, g }: { s: Ses; onSil?: () => void; buyuk?: boolean; g?: string }) {
  const [src, setSrc] = useState<string>(), toast = useToast(); useEffect(() => { const u = URL.createObjectURL(s.blob); setSrc(u); return () => URL.revokeObjectURL(u); }, [s.blob]);
  return <Calar src={src} sure={s.sure} dalga={s.dalga} ad={s.ad} buyuk={buyuk} g={g} bekler={!!s.hata && !s.taslak} onSil={buyuk ? undefined : onSil ?? (() => { void sesSil(s.id); toast.ok('Recording deleted', () => void sesGeri(s)); })} />;
}
/** all recordings of an idea, a task or a note: the ones in her files and the ones on their way */
export function Sesler({ type, id, bekleyen = [] }: { type: EkTur; id?: string; bekleyen?: string[] }) {
  const l = useSesler(type, id), yol = useBekleyen((h) => (h.k === 'bag' && h.type === type && h.id === id) || (h.k === 'fikir' && type === 'idea' && h.id === id) || (h.k === 'not' && type === 'note' && h.id === id)).filter((s) => !l.some((f) => f.title === s.ad)), yeni = useYerel(bekleyen).filter((s) => !yol.includes(s));
  if (!l.length && !yol.length && !yeni.length) return null;
  return <div className="ses-l">{l.map((f) => <DosyaCalar key={f.id} file={f} />)}{[...yol, ...yeni].map((s) => <YerelCalar key={s.id} s={s} />)}</div>;
}
/** recordings on their way to a place whose own list cannot show them yet */
export function YoldakiSesler({ f }: { f: (h: Hedef) => boolean }) { const l = useBekleyen(f); return l.length ? <div className="ses-l">{l.map((s) => <YerelCalar key={s.id} s={s} />)}</div> : null; }
