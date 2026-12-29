// Small building blocks of the Su19 look, for React.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { addLayer, boyandi, hot, paintings, type PaintSpec } from './engine';
import { type Renk } from './pal';
import { dab, fikirResim, picture, signOf, type PicKind, type Stroke } from './signs';

/** Put first inside a positioned box: everything of glass, chrome and paint in that box is drawn here, behind its words. */
export function GlassLayer({ scroll = false }: { scroll?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const root = wrap.current!.parentElement!; root.setAttribute('data-layer', '');
    const off = addLayer(cv.current!, root, scroll ? (root.closest('.scroller') as HTMLElement | null) : null); hot(500);
    return () => { off(); root.removeAttribute('data-layer'); };
  }, [scroll]);
  return <div className={scroll ? 'gl-wrap' : 'gl-wrap gl-fixed'} ref={wrap} aria-hidden="true"><canvas ref={cv} /></div>;
}

type PaintProps = { strokes: Stroke[]; w?: number; h?: number; fit?: PaintSpec['fit']; grow?: boolean; sway?: number; clip?: number; g?: string; className?: string; style?: CSSProperties; r?: Renk; label?: string; children?: ReactNode };
/** running paint: any list of brush strokes */
export function Paint({ strokes, w = 100, h = 100, fit, grow, sway, clip, g, className = '', style, r, label, children }: PaintProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { const el = ref.current!; paintings.set(el, { strokes, w, h, fit, grow, sway, clip }); boyandi(el); return () => { paintings.delete(el); }; }, [strokes, w, h, fit, grow, sway, clip]);
  return <span ref={ref} className={`pt-box ${className}`} data-paint="" data-g={g} data-r={r} style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{children}</span>;
}
/** a painted sign (menu, headings, empty boxes) */
export const Sign = ({ name, size = 38, className = '', sway = 0.045 }: { name: string; size?: number; className?: string; sway?: number }) => <Paint strokes={signOf(name)} className={`sign ${className}`} style={{ width: size, height: size }} sway={sway} />;
export function Dab({ renk, size = 30, seed = 3, className = '' }: { renk: Renk; size?: number; seed?: number; className?: string }) {
  const s = useMemo(() => dab(renk, seed), [renk, seed]);
  return <Paint strokes={s} w={60} h={60} className={`dab ${className}`} style={{ width: size, height: size }} />;
}
/** a painting in a chrome frame: one stroke for every day that was lived */
export function Tablo({ kind, seed, n, mix, night = true, w = 220, h = 150, className = '', style, label, clip = 8, children }: { kind: PicKind; seed: number; n: number; mix?: number[]; night?: boolean; w?: number; h?: number; className?: string; style?: CSSProperties; label?: string; clip?: number; children?: ReactNode }) {
  const m = mix?.map((x) => Math.round(x * 100) / 100).join();
  const s = useMemo(() => picture(kind, seed, n, w, h, mix), [kind, seed, n, w, h, m]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Paint strokes={s} w={w} h={h} fit="cover" grow clip={clip} g={night ? 'tablo' : 'kagit'} className={`tablo ${className}`} style={style} label={label}>{children}</Paint>;
}
/** glass tube that fills with paint */
export const Tup = ({ v, r, className = '', style, label }: { v: number; r?: Renk; className?: string; style?: CSSProperties; label?: string }) => <span className={`tup ${className}`} data-g={className.includes('dik') ? 'tubeV' : 'tube'} data-v={Math.max(0, Math.min(1, v)).toFixed(3)} data-r={r} style={style} role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} />;
export const Damla = ({ on, onClick, label, r, size = 34 }: { on: boolean; onClick: () => void; label: string; r?: Renk; size?: number }) => <button type="button" className={`damla${on ? ' on' : ''}`} data-g="drop" data-r={r} aria-pressed={on} aria-label={label} style={{ width: size, height: size }} onClick={(e) => { e.stopPropagation(); onClick(); }} />;

/** A long running stroke as wide as its box: a week, a project, a habit. `v` = how far it has come; the rest waits as an empty glass tube. */
export function Akis({ pal, v = 1, amp = 0, t = 8, h, seed = 4, widths, glass = true, className = '', style, label, children }: { pal: Renk[]; v?: number; amp?: number; t?: number; h?: number; seed?: number; widths?: number[]; glass?: boolean; className?: string; style?: CSSProperties; label?: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0); const H = h ?? Math.round(2 * (t + amp) + 8), c = Math.max(0, Math.min(1, v));
  useLayoutEffect(() => { const el = ref.current!; const f = () => setW(Math.round(el.clientWidth)); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect(); }, []);
  const k = pal.join(), wk = widths?.map((x) => x.toFixed(2)).join();
  const strokes = useMemo<Stroke[]>(() => {
    if (!w || c <= 0.004) return []; const L = Math.max(t * 1.6, (w - 2 * t) * c), am = amp * Math.min(1, L / (t * 16)), n = Math.max(4, Math.min(46, widths ? widths.length * 2 : Math.round(L / 42))), p: number[][] = [];
    for (let i = 0; i <= n; i++) { const f = i / n, wi = widths ? widths[Math.min(widths.length - 1, Math.round(f * (widths.length - 1)))] : 0.93 + 0.09 * Math.sin(i * 2.1 + seed); p.push([t + f * L, H / 2 + am * Math.sin(f * Math.PI * (c < 1 ? 2 : 2.6) + (c < 1 ? 0 : 0.5)) + 0.6 * Math.sin(i * 1.7 + seed), Math.max(1.4, t * wi)]); }
    const cols = pal.length > 6 ? Array.from({ length: 6 }, (_, i) => pal[Math.round((i / 5) * (pal.length - 1))]) : pal.length ? pal : (['krom'] as Renk[]);
    return [{ p, pal: cols, seed, blur: Math.min(10, t * 0.6), shadow: 0.34, fray: 0.4, fold: amp > 8 ? 0.7 : 0.35, sm: t * 0.6 } as Stroke];
  }, [w, H, c, amp, t, k, seed, wk]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className={`akis ${className}`} style={{ height: H, ...style }} role={label ? 'img' : undefined} aria-label={label}>
      {glass && c < 1 && <span className="akis-t" data-g="tube" data-v="0" style={{ left: c > 0.02 ? `max(0px, calc(${(c * 100).toFixed(1)}% - ${t * 3}px))` : 0, height: t * 2 + 1 }} />}
      {strokes.length > 0 && <Paint strokes={strokes} w={w} h={H} grow className="akis-p" />}{children}
    </div>
  );
}

const FJ = new Map<number, Stroke[]>(); const fikirS = (j: number) => { let s = FJ.get(j); if (!s) { s = fikirResim(j, 50); FJ.set(j, s); } return s; };
/** a small round picture for an idea; which one comes from the idea itself, so it always keeps its own */
export function FikirResmi({ id, size = 62, className = '' }: { id: string; size?: number; className?: string }) {
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; const j = h % 7;
  return <span className={`fdisk ${className}`} data-g="medal" data-v={size > 80 ? 6 : 4} data-fill={j + 1} style={{ width: size, height: size }} aria-hidden="true"><span className="fdisk-in"><Paint strokes={fikirS(j)} w={100} h={100} fit="cover" clip={0} sway={0.02} style={{ width: '100%', height: '100%' }} /></span></span>;
}
