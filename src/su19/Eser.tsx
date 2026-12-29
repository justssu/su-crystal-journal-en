// Her own artworks, one after another: the picture opens like a pool of light. The same clock everywhere, so the journal,
// the desktop tool and the phone widget walk through the same day's order. Also: her own words kept with a picture.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { NotebookPen } from 'lucide-react';
import { useNfts, type Nft } from '../lib/nft';
import { useProfile } from '../lib/data';
import { usePrefsWriter } from '../lib/ui';
import { hot } from './engine';

/** today's order of her artworks: every day a new walk through all of them, no picture twice */
export function dayOrder(items: Nft[], day = Math.floor(Date.now() / 864e5)): Nft[] {
  const a = items.filter((n) => n.thumb); let s = (day * 2654435761) >>> 0 || 1;
  for (let i = a.length - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const eserLink = (n: Nft) => `/collections/${n.c}?artwork=${n.contract.slice(0, 10).toLowerCase()}-${n.tokenId}`;
/** a number that grows by one every `sec` seconds (the same number on every screen) */
export function useTurn(sec: number) {
  const now = () => Math.floor(Date.now() / (sec * 1000)), [t, set] = useState(now);
  useEffect(() => { const i = setInterval(() => { if (!document.hidden) set(now()); }, 1000); return () => clearInterval(i); }, [sec]); // eslint-disable-line react-hooks/exhaustive-deps
  return t;
}
/** the artwork of this moment; `another()` steps on by hand */
export function useEser(sec = 30, from = 0) {
  const d = useNfts().data, day = Math.floor(Date.now() / 864e5), list = useMemo(() => dayOrder(d?.items ?? [], day), [d, day]), t = useTurn(sec), [plus, setPlus] = useState(from);
  const n = list.length ? list[(t + plus) % list.length] : undefined;
  return { n, next: list.length > 1 ? list[(t + plus + 1) % list.length] : undefined, col: d?.collections.find((c) => c.slug === n?.c)?.name, another: () => setPlus((x) => x + 1) };
}
type Kare = { src: string; alt: string };
/** a picture that changes: the new one opens from a point as a pool of light, the old one waits under it */
export function EserResmi({ src, alt, ahead }: { src: string; alt: string; ahead?: string | null }) {
  const [now, setNow] = useState<Kare | null>(null), [old, setOld] = useState<Kare | null>(null), cur = useRef<Kare | null>(null), k = useRef(0);
  useEffect(() => {
    let on = true; const im = new Image(); im.src = src;
    im.decode().then(() => { if (!on || cur.current?.src === src) return; setOld(cur.current); cur.current = { src, alt }; k.current++; setNow(cur.current); hot(300); }).catch(() => undefined);
    return () => { on = false; };
  }, [src, alt]);
  useEffect(() => { if (ahead) { const im = new Image(); im.src = ahead; } }, [ahead]);
  const j = k.current, at = { '--ex': `${20 + ((j * 37) % 61)}%`, '--ey': `${18 + ((j * 53) % 63)}%` } as CSSProperties;
  return <span className="eser-r" style={at}>{old && <img src={old.src} alt="" />}{now && <img key={j} className={old ? 'yeni' : 'ilk'} src={now.src} alt={now.alt} />}{old && <i key={`i${j}`} aria-hidden="true" />}</span>;
}

/** her own words for one picture: saved by themselves, kept with her account (ui_prefs.pic_notes) */
export function PicNote({ id }: { id: string }) {
  const kept = useProfile().data?.ui_prefs?.pic_notes?.[id] ?? '', write = usePrefsWriter(), [v, setV] = useState(kept), [st, setSt] = useState(''), dirty = useRef(false), val = useRef(kept);
  const save = () => { if (!dirty.current) return; dirty.current = false; const t = val.current.trim(); write((u) => { const m = { ...(u.pic_notes ?? {}) }; if (t) m[id] = t.slice(0, 8000); else delete m[id]; return { ...u, pic_notes: m }; }, false); setSt('Saved'); };
  const saveR = useRef(save); saveR.current = save;
  useEffect(() => { if (!dirty.current) { setV(kept); val.current = kept; } }, [kept]);
  useEffect(() => { if (!dirty.current) return; const t = setTimeout(() => saveR.current(), 900); return () => clearTimeout(t); }, [v]);
  useEffect(() => () => saveR.current(), []);
  return <label className="pic-note"><span className="row"><NotebookPen size={15} /><b>My note</b><small className="small muted">{st}</small></span>
    <textarea className="textarea" rows={3} value={v} placeholder="Write about this picture…" onChange={(e) => { dirty.current = true; val.current = e.target.value; setSt(''); setV(e.target.value); }} onBlur={() => saveR.current()} onKeyDown={(e) => e.stopPropagation()} /></label>;
}
