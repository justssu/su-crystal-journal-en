// Metin içi biçim (salt okunur görünümler: geçmiş, yazdırma, günlük önizleme). Söz dizimi ve ayrıştırıcı rich.ts'de (iç içe biçimler dahil).
import type { ReactNode } from 'react';
import { parse, type Node2 } from './rich';

export const HAS_MARKUP = /\*|`|\[|https?:\/\/|__|~~|==|\{[chd]:/;
export const PAGE_TOKEN = /\[\[page:([0-9a-f-]{36})\|([^\]]*)\]\]/g;
const URL_RE = /(https?:\/\/[^\s<>()]+)/g;

export function renderInline(text: string, onPage?: (id: string) => void, titleOf?: (id: string) => string | undefined): ReactNode[] {
  let k = 0;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  const r = (ns: Node2[]): ReactNode[] => ns.flatMap((n): ReactNode[] => {
    if (typeof n === 'string') return n.split(URL_RE).map((p, i) => (i % 2 ? <a key={k++} href={p} target="_blank" rel="noopener noreferrer" onClick={stop}>{p.replace(/^https?:\/\//, '').slice(0, 60)}</a> : p));
    switch (n.t) {
      case 'b': return [<strong key={k++}>{r(n.c)}</strong>];
      case 'i': return [<em key={k++}>{r(n.c)}</em>];
      case 'bi': return [<strong key={k++}><em>{r(n.c)}</em></strong>];
      case 'u': return [<u key={k++}>{r(n.c)}</u>];
      case 's': return [<s key={k++}>{r(n.c)}</s>];
      case 'm': return [<mark key={k++}>{r(n.c)}</mark>];
      case 'code': return [<code key={k++}>{r(n.c)}</code>];
      case 'c': return [<span key={k++} style={{ color: n.v }}>{r(n.c)}</span>];
      case 'h': return [<mark key={k++} style={{ background: n.v }}>{r(n.c)}</mark>];
      case 'd': return [<span key={k++} className="date-chip" title={n.v}>📅 {n.label}</span>];
      case 'page': return [<button type="button" key={k++} className="pg-mention" onClick={(e) => { stop(e); onPage?.(n.id); }}>{titleOf?.(n.id) ?? (n.title || 'Page')}</button>];
      case 'a': return [<a key={k++} href={n.href} target="_blank" rel="noopener noreferrer" onClick={stop}>{r(n.c)}</a>];
    }
    return [];
  });
  return r(parse(text));
}
