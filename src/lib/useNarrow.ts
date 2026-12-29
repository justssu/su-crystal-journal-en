import { useEffect, useState } from 'react';

/** true on phone widths (≤760px, the one-column layout); follows rotation / window resizing. */
export function useNarrow(max = 760) {
  const q = `(max-width: ${max}px)`;
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
}
