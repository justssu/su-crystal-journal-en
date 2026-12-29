// A list that scrolls inside its own box (Home). As soon as it really scrolls it gets a glass layer of its own: the finger moves words and glass as ONE picture.
// Without it the page painted the glass of the rows after the words had already moved, and the boxes trembled behind them (owner's iPhone, 29 Dec 2026).
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GlassLayer } from '../su19/parts';

export function KayanListe({ className, children }: { className: string; children: ReactNode }) {
  const dis = useRef<HTMLDivElement>(null), ic = useRef<HTMLDivElement>(null), [kayar, setKayar] = useState(false);
  useLayoutEffect(() => {
    const d = dis.current!, bak = () => setKayar(d.scrollHeight > d.clientHeight + 1);
    bak(); const ro = new ResizeObserver(bak); ro.observe(d); ro.observe(ic.current!); return () => ro.disconnect();
  }, []);
  return <div className="scroll-y scroller" ref={dis}><div className={`kay ${className}`} ref={ic}>{children}{kayar && <GlassLayer scroll />}</div></div>;
}
