// Text of a painted heading → the same text, its emojis in spans of their own (see ../emoji.ts).
import { jsx as J, jsxs as JS } from 'react/jsx-runtime';
import { basMi, emojiVar, parcala } from '../emoji';
type P = { children?: unknown; className?: unknown } | null;
const bol = (s: string, key?: string) => JS('span', { className: 'emo-s', children: parcala(s).map((p, i) => (p.emoji ? J('span', { className: 'emo', children: p.s }, i) : p.s)) }, key);
export function hazir(type: unknown, props: P): P {
  if (!props || !basMi(type, props.className)) return props; const c = props.children;
  if (emojiVar(c)) return { ...props, children: bol(c) };
  if (!Array.isArray(c) || !c.some((x) => typeof x === 'string')) return props;
  // words that belong together ({icon} {title}) stay one run of text
  if (c.every((x) => x == null || typeof x === 'boolean' || typeof x === 'string' || typeof x === 'number')) { const s = c.filter((x) => typeof x !== 'boolean' && x != null).join(''); return emojiVar(s) ? { ...props, children: bol(s) } : props; }
  return c.some(emojiVar) ? { ...props, children: c.map((x, i) => (emojiVar(x) ? bol(x, `emo${i}`) : x)) } : props;
}
