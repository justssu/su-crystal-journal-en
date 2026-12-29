// The words of a note on its card: what does not fit is read by scrolling inside the card (wheel or finger); at the end the page goes on by itself.
import { useEffect, useRef } from 'react';

export function KayanYazi({ children, className = '' }: { children: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const e = ref.current; if (!e) return;
    // the edge fades only where there is more to read
    const bak = () => { e.toggleAttribute('data-ust', e.scrollTop > 3); e.toggleAttribute('data-alt', e.scrollHeight - e.clientHeight - e.scrollTop > 3); };
    bak(); const ro = new ResizeObserver(bak); ro.observe(e); e.addEventListener('scroll', bak, { passive: true });
    return () => { ro.disconnect(); e.removeEventListener('scroll', bak); };
  }, [children]);
  return <p ref={ref} className={`small kayan no-i18n ${className}`}>{children}</p>;
}
