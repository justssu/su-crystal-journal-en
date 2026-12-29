// "Record voice": keeps the sound itself (the microphone beside it turns speech into words). Press, speak, pause if you like, stop, listen, keep it
// or throw it away. While it records her voice moves in the ball of liquid glass (kure.ts); in the small desktop tool a line of bars does.
import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AudioLines, Check, Pause, Play, Square, Trash2 } from 'lucide-react';
import { useToast } from '../../components/ui';
import { platform } from '../../lib/platform';
import { freeze } from '../engine';
import { konusBitir, konusVar } from '../konus';
import { kure } from '../kure';
import { mik } from '../mikrofon';
import { play, sesKes } from '../sound';
import { dalgaYap, kimlik, sesAdi, sesBaslat, sesKoy, sesSil, sesSoyle, sesYolla, type Hedef, type Ses, type EkTur } from './depo';
import { kaydedilir, macApp, kayitBaslat, SesHata, type Kayitci } from './kayitci';
import { sesSustur, sureYaz, useSoz, YerelCalar } from './SesCalar';

/** half an hour more than anybody speaks; also what the files can hold */
const EN_UZUN = 90 * 60;
type Faz = 'hazir' | 'kayit' | 'ara' | 'son' | 'dinle';
type Is = { faz: Faz; hedef: () => Hedef | null; oldu?: (s: Ses) => void; k: Kayitci | null; sure: number; at: number; v: number[]; ses?: Ses; uzun?: boolean };
let is: Is | null = null, sorun: ((m: string) => void) | null = null, soz: ((m: string) => void) | null = null, duzey = 0; const kulak = new Set<() => void>(), haber = () => kulak.forEach((f) => f());
const gecen = (t: Is) => t.sure + (t.faz === 'kayit' ? (performance.now() - t.at) / 1000 : 0);
const SOZ = { izin: platform === 'ios' ? 'The microphone is not allowed. Open Settings → SU’rreal and turn on Microphone.' : macApp ? 'The microphone is not allowed. Open System Settings → Privacy & Security → Microphone and turn on SU’rreal.' : 'The microphone is not allowed. Allow it for this page in your browser.', yok: 'No microphone was found.', baska: 'It could not record just now. Please try again.' };
const kapat = () => { is = null; mik.kayit = false; sesKes(false); haber(); };

export async function kayitAc(hedef: () => Hedef | null, oldu?: (s: Ses) => void) {
  if (is || !kaydedilir) return; mik.kayit = true; sesSustur(); const t: Is = { faz: 'hazir', hedef, oldu, k: null, sure: 0, at: 0, v: [] }; is = t; duzey = 0; haber();
  // if she was just talking into a field, those words are finished first
  if (konusVar()) { konusBitir(); for (let i = 0; i < 80 && konusVar(); i++) await new Promise((r) => setTimeout(r, 100)); }
  try {
    const k = await kayitBaslat({ ses: (v) => { if (is !== t) return; duzey = v; if (t.faz === 'kayit') { t.v.push(v); if (t.v.length > 6000) t.v = t.v.filter((_, i) => i % 2); if (gecen(t) > EN_UZUN) { t.uzun = true; void kayitDur(); } } }, durum: (d) => { if (is === t && (t.faz === 'kayit' || t.faz === 'ara') && t.faz !== d) gecis(t, d); }, hata: () => { if (is === t && (t.faz === 'kayit' || t.faz === 'ara')) void kayitDur(); } });
    if (is !== t) return k.birak(); t.k = k; sesKes(true); t.at = performance.now(); t.faz = 'kayit'; haber();
  } catch (x) { if (is === t) kapat(); sorun?.(SOZ[x instanceof SesHata ? x.tur : 'baska']); }
}
function gecis(t: Is, d: 'kayit' | 'ara') { if (d === 'ara') { t.sure = gecen(t); duzey = 0; } else t.at = performance.now(); t.faz = d; haber(); }
const araVer = () => { const t = is; if (!t?.k) return; if (t.faz === 'kayit') { t.k.ara(); gecis(t, 'ara'); } else if (t.faz === 'ara') { t.k.surdur(); gecis(t, 'kayit'); } };
async function kayitDur() {
  const t = is; if (!t?.k || (t.faz !== 'kayit' && t.faz !== 'ara')) return; t.sure = gecen(t); t.faz = 'son'; duzey = 0; haber();
  try { const b = await t.k.dur(); if (!b) throw new SesHata('baska'); t.ses = await sesKoy({ blob: b, sure: t.sure, dalga: dalgaYap(t.v), ad: sesAdi(), at: Date.now(), hedef: t.hedef(), taslak: true }); t.k.birak(); t.faz = 'dinle'; mik.kayit = false; sesKes(false); haber(); }
  catch { t.k.birak(); kapat(); sorun?.(SOZ.baska); }
}
function sakla() { const t = is; if (!t?.ses) return; sesSustur(); const s = t.ses; kapat(); play('drop'); void sesYolla(s.id, s.hedef); t.oldu?.(s); const h = s.hedef?.k; if (h === 'fikir') soz?.('Your recording is kept in Ideas & Notes ✦'); if (h === 'kutu') soz?.('Your recording is kept in the Inbox'); }

/** the panel, and the one who sends what is waiting */
export function KayitHost({ uid, kucuk }: { uid?: string; kucuk?: boolean }) {
  const [, tick] = useReducer((n: number) => n + 1, 0), cv = useRef<HTMLCanvasElement>(null), sa = useRef<HTMLElement>(null), dur = useRef<HTMLButtonElement>(null), toast = useToast(), t = is, canli = !!t && t.faz !== 'dinle';
  useEffect(() => { kulak.add(tick); sorun = (m) => toast.fail(new Error(m)); soz = (m) => toast.ok(m); sesSoyle((m) => toast.ok(m === 'bekliyor' ? 'Your recording is safe on this device. It will be sent as soon as it can.' : 'This browser cannot keep the recording. Please leave the window open until it is sent.')); return () => { kulak.delete(tick); sorun = soz = null; }; }, [toast]);
  useEffect(() => { if (uid) void sesBaslat(uid); }, [uid]);
  useEffect(() => { if (!canli) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [canli]);
  useEffect(() => { if (!canli) return; const i = setInterval(() => { if (sa.current && is) sa.current.textContent = sureYaz(Math.floor(gecen(is))); }, 200); return () => clearInterval(i); }, [canli]);
  useEffect(() => { if (!canli || !cv.current) return; if (kucuk) return cubuk(cv.current); freeze(true); const off = kure(cv.current, () => (is?.faz === 'kayit' ? duzey : 0.02), () => (is?.faz === 'son' ? 2 : is?.faz === 'hazir' ? 0 : 1)); return () => { off(); freeze(false); }; }, [canli, kucuk]);
  useEffect(() => { if (t) dur.current?.focus({ preventScroll: true }); }, [t?.faz]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t) return null;
  const at = () => { const s = t.ses!; sesSustur(); void sesSil(s.id); const { hedef, oldu } = t; kapat(); toast.ok('Recording thrown away', () => { if (is) return; void sesKoy({ blob: s.blob, sure: s.sure, dalga: s.dalga, ad: s.ad, at: s.at, hedef: s.hedef, taslak: true }).then((y) => { is = { faz: 'dinle', hedef, oldu, k: null, sure: s.sure, at: 0, v: [], ses: y }; haber(); }); }); };
  const baslik = t.faz === 'dinle' ? 'Your recording' : t.faz === 'ara' ? 'Paused' : t.faz === 'kayit' ? 'Recording your voice' : t.faz === 'son' ? 'Keeping the sound…' : 'Getting ready…';
  const ic: ReactNode = <>
    {canli && <canvas ref={cv} aria-hidden />}
    <b className="dinler-b">{baslik}</b>
    {canli && <strong ref={sa} className="ses-sa no-i18n" role="timer" data-on={t.faz === 'kayit' || undefined}>{sureYaz(Math.floor(gecen(t)))}</strong>}
    {t.faz === 'dinle' && t.ses && <YerelCalar s={t.ses} buyuk g="none" />}
    {!kucuk && <p className="dinler-n">{t.faz === 'dinle' ? (t.uzun ? 'It stopped by itself after an hour and a half. Listen to it, then keep it or throw it away.' : 'Listen to it, then keep it or throw it away.') : 'Only the sound is kept; it is not turned into writing.'}</p>}
    <div className="ses-dg">
      {(t.faz === 'kayit' || t.faz === 'ara') && <><button type="button" className="dinler-dur" data-snd="none" onClick={araVer}>{t.faz === 'ara' ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}<span>{t.faz === 'ara' ? 'Go on' : 'Pause'}</span></button>
        <button type="button" ref={dur} className="dinler-dur ana" data-snd="none" onClick={() => void kayitDur()}><Square size={14} fill="currentColor" /><span>Stop</span></button></>}
      {t.faz === 'dinle' && <><button type="button" className="dinler-dur" data-snd="none" onClick={at}><Trash2 size={16} /><span>Throw away</span></button><button type="button" ref={dur} className="dinler-dur ana" data-snd="none" onClick={sakla}><Check size={17} strokeWidth={2.6} /><span>Keep</span></button></>}
    </div>
  </>;
  return createPortal(<div className={`dinler no-glass kayit${kucuk ? ' kucuk' : ''}`} role="dialog" aria-modal="true" aria-label="Record voice" data-faz={t.faz} onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}>{ic}</div>, document.getElementById('root') ?? document.body);
}
/** her voice as a running line of bars, for the small tool */
function cubuk(cv: HTMLCanvasElement) {
  const c = cv.getContext('2d')!, iz: number[] = []; let raf = 0, son = 0;
  const ciz = (at: number) => { raf = requestAnimationFrame(ciz); if (at - son < 50) return; son = at; if (is?.faz === 'kayit') iz.push(duzey); const k = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== W * k) { cv.width = W * k; cv.height = H * k; } c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--pl2').trim() || '#fff'; c.lineWidth = 3; c.lineCap = 'round'; const n = Math.floor(W / 6); c.beginPath(); for (let i = 0; i < n; i++) { const v = iz[iz.length - n + i] ?? 0, h = 1 + v * (H / 2 - 3); c.moveTo(i * 6 + 3, H / 2 - h); c.lineTo(i * 6 + 3, H / 2 + h); } c.stroke(); };
  raf = requestAnimationFrame(ciz); return () => cancelAnimationFrame(raf);
}

/** the button: always the same sign and name, wherever a recording can be kept */
export function SesDugme({ hedef, oldu, yazi, className = 'btn krom', boy = 18, g }: { hedef: () => Hedef | null; oldu?: (s: Ses) => void; /** with its name written beside the sign */ yazi?: boolean; className?: string; boy?: number; g?: string }) {
  const L = useSoz(); if (!kaydedilir) return null;
  return <button type="button" className={`${className} ses-b${yazi || className.startsWith('eb') ? '' : ' icon-btn'}`} data-g={g} data-snd="none" aria-label={L('Record voice')} title={L('Record voice')} onClick={(e) => { e.preventDefault(); e.stopPropagation(); void kayitAc(hedef, oldu); }}><AudioLines size={boy} />{yazi && <span>{L('Record voice')}</span>}</button>;
}
export const yeniFikir = (project_id?: string): Hedef => ({ k: 'fikir', id: kimlik(), project_id });
/** an idea or a task that is not saved yet: its recordings wait for it; closed without saving, they go to the Inbox */
export function useYeniSesler(type: EkTur, id?: string) {
  const [, tick] = useReducer((n: number) => n + 1, 0), l = useRef<string[]>([]), toast = useToast();
  useEffect(() => { const ref = l; return () => { const k = ref.current; if (!k.length) return; ref.current = []; k.forEach((x) => void sesYolla(x, { k: 'kutu' })); toast.ok('Your recording is kept in the Inbox'); }; }, [toast]);
  return { var: l.current.length > 0, liste: l.current, dugme: <SesDugme yazi className="btn btn-glass btn-sm" boy={15} hedef={() => (id ? { k: 'bag', type, id } : null)} oldu={(s) => { if (!id) { l.current = [...l.current, s.id]; tick(); } }} />,
    /** the idea or task now exists */
    bagla: (yeni?: string) => { const k = l.current; l.current = []; k.forEach((x) => void sesYolla(x, yeni ? { k: 'bag', type, id: yeni } : { k: 'kutu' })); } };
}
