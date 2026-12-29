// Emojis keep their own colours. The headings are painted (a gradient seen through the letters, or the painter's mother-of-pearl): there an emoji
// was only a hole in the shape of itself. So when a heading is written on the page, an emoji gets a small span of its own (`.emo`, su19.css) that is not
// painted. This happens in one place for every heading, in the function that turns JSX into elements (src/su19/jsx/), so a new page needs nothing.
// Her words are stored and read exactly as she wrote them.
const EMO = /(?:\p{RI}\p{RI}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{EMod}?[\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{EMod}?)*)/gu;
const HIZLI = /[\p{RI}\u20E3\p{Extended_Pictographic}]/u;
const cv = typeof document === 'undefined' ? null : document.createElement('canvas'), renk = new Map<string, boolean>();
/** ✦, ✓ or © are letters and take the paint; 💡 is a picture. Signs that may be either are drawn once and looked at. */
function renkli(e: string): boolean {
  if (/\p{Emoji_Presentation}|\uFE0F|\u20E3/u.test(e)) return true; let r = renk.get(e); if (r !== undefined) return r; r = false;
  const c = cv?.getContext('2d', { willReadFrequently: true }); if (c && cv) { cv.width = cv.height = 24; c.font = `18px ${getComputedStyle(document.documentElement).getPropertyValue('--bas') || 'serif'}`; c.fillStyle = '#000'; c.fillText(e, 1, 19); const d = c.getImageData(0, 0, 24, 24).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && Math.max(d[i], d[i + 1], d[i + 2]) > 40) { r = true; break; } }
  renk.set(e, r); return r;
}
/** a text in pieces: words, and the emojis between them */
export function parcala(s: string): { i: number; s: string; emoji: boolean }[] {
  if (!HIZLI.test(s)) return [{ i: 0, s, emoji: false }]; const out: { i: number; s: string; emoji: boolean }[] = []; let at = 0;
  for (const m of s.matchAll(EMO)) { if (!renkli(m[0])) continue; if (m.index! > at) out.push({ i: at, s: s.slice(at, m.index), emoji: false }); out.push({ i: m.index!, s: m[0], emoji: true }); at = m.index! + m[0].length; }
  if (at < s.length) out.push({ i: at, s: s.slice(at), emoji: false }); return out;
}

// ── headings: every piece of text in them passes here ──
const BAS = /^h[1-4]$/, BOYALI = /(^|\s)(h-ad|page-title|marka|cr-cap|nav-group-h|lbl|baslik-y|dinler-b|pn-no|pn-b)(\s|$)/;
export const basMi = (type: unknown, cls: unknown) => typeof type === 'string' && (BAS.test(type) || (typeof cls === 'string' && type !== 'input' && type !== 'textarea' && BOYALI.test(cls)));
export const emojiVar = (s: unknown): s is string => typeof s === 'string' && HIZLI.test(s) && parcala(s).some((p) => p.emoji);
