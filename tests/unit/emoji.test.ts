import { describe, expect, it } from 'vitest';
import { basMi, emojiVar, parcala } from '../../src/su19/emoji';
const em = (s: string) => parcala(s).filter((p) => p.emoji).map((p) => p.s);
describe('emojis in headings', () => {
  it('finds whole emojis: skin tones, flags, joined ones, keycaps', () => expect(em('a 👩🏽‍🎨b 🇹🇷 👨‍👩‍👧❤️ 1️⃣ 🏴󠁧󠁢󠁥󠁮󠁧󠁿 👍🏿')).toEqual(['👩🏽‍🎨', '🇹🇷', '👨‍👩‍👧', '❤️', '1️⃣', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '👍🏿']));
  it('never changes a word', () => { for (const s of ['Su 😭😭🫂 ok', 'İş ✦ 12 #3', '', '🌸']) expect(parcala(s).map((p) => p.s).join('')).toBe(s); });
  it('leaves letters, numbers and signs painted', () => { for (const s of ['Bugün 24', '© 2026', '#3 *', '✦ SU’rreal']) expect(emojiVar(s)).toBe(false); });
  it('only headings', () => { expect(basMi('h3', undefined)).toBe(true); expect(basMi('span', 'h-ad')).toBe(true); expect(basMi('p', 'small')).toBe(false); expect(basMi('input', 'page-title')).toBe(false); });
});
