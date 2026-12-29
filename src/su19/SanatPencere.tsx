// The castle window: her own drawn frame of chrome, doves and crystal drops, with her artworks behind its panes (see pencereCam.ts).
import { useEffect, useRef, type CSSProperties } from 'react';
import { akiyor, netlik } from './engine';
import { Uclu } from './uclu';
import { camCiz, camDurdu, camSira, camSon, kareOf, type Kare } from './pencereCam';

type P = { src?: string | null; next?: string | null; dim?: number; seed?: number; label?: string; className?: string; style?: CSSProperties };
export function Pencere({ src, next, dim = 0, seed = 1, label, className = '', style }: P) {
  const ref = useRef<HTMLSpanElement>(null), st = useRef<{ a: Kare | null; b: Kare | null; t0: number }>({ a: null, b: null, t0: 0 }), opt = useRef({ dim, seed }); opt.current = { dim, seed };
  useEffect(() => { let on = true; if (!src) return; void kareOf(src).then((k) => { if (!on || !k || st.current.a?.src === k.src) return; st.current = { a: k, b: st.current.a, t0: performance.now() }; }); return () => { on = false; }; }, [src]);
  useEffect(() => { if (!next) return; const t = setTimeout(() => void kareOf(next), 2600); return () => clearTimeout(t); }, [next]);
  useEffect(() => {
    // it lives with the liquid (engine.ts) and in the same way: a few whole, sharp pictures a second on canvases that lie unseen, and the screen melts one into the next (uclu.ts)
    const kap = ref.current!, still = matchMedia('(prefers-reduced-motion: reduce)').matches, u = new Uclu<string>(kap, null, false, () => camSira); let raf = 0, bek = 0, seen = true, t = 40, ilk = '', dolu = 0;
    const io = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) kur(0); }); io.observe(kap);
    const kur = (ms: number) => { clearTimeout(bek); bek = window.setTimeout(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }, ms); };
    const tick = (now: number) => {
      const s = st.current, w = kap.offsetWidth, h = kap.offsetHeight, erir = !!s.b && now - s.t0 < 2700, key = `${s.a?.src}:${w}:${h}:${erir}:${opt.current.dim}:${netlik()}`, ms = erir ? 90 : 400, yeni = key !== ilk;
      if (!seen || camDurdu() || document.hidden || w < 2 || (!yeni && !erir && (!akiyor() || still))) { kur(300); return; } if (!yeni && now < dolu - 24) { kur(dolu - now - 20); return; }
      const m = s.b ? Math.min(1, (now + ms - s.t0) / 2600) : 1, i = u.bos(now), y = u.l[i], k = netlik(), oldu = camCiz(y.c2, { a: s.a, b: s.b, mix: m >= 1 || still ? 1 : m * m * (3 - 2 * m), w, h, k, t: still ? t : (t += ms / 1000), dim: opt.current.dim, seed: opt.current.seed });
      if (!oldu) { kur(120); return; } y.cv.style.width = `${w}px`; y.cv.style.height = `${h}px`; u.gec(i, ilk ? ms : 0, now); /* it comes up with its picture */ camSon(); dolu = now + (ilk ? ms : 0); if (s.a) ilk = key; kur(Math.max(0, ms - 20));
    };
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); clearTimeout(bek); io.disconnect(); u.bitir(); u.l.forEach((q) => q.cv.remove()); };
  }, []);
  return <span ref={ref} className={`pencere ${className}`} style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
