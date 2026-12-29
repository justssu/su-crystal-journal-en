import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/lib/supabase', () => ({ supabase: {} }));
vi.mock('../../src/lib/data', () => ({}));
import { hashWords, nearDays, parsePast, plainWords, sameDays } from '../../src/lib/memories';
const T = '2026-12-26', day = (d: string) => ({ kind: 'day', day: d });
describe('on this day', () => {
  it('brings the same day of earlier years', () => { expect(sameDays(T, 3).map((a) => a.day)).toEqual(['2025-12-26', '2024-12-26', '2023-12-26']); });
  it('29 February comes back on the 28th, and only leap years on the 29th', () => {
    expect(sameDays('2027-02-28', 4).map((a) => a.day)).toEqual(['2026-02-28', '2025-02-28', '2024-02-28', '2024-02-29', '2023-02-28']);
    expect(sameDays('2028-02-29', 8).map((a) => a.day)).toEqual(['2024-02-29', '2020-02-29']);
    expect(sameDays('2028-02-28', 4).map((a) => a.day)).not.toContain('2024-02-29');
  });
  it('months are cut at their end', () => { expect(nearDays('2026-12-31').map((a) => a.day)).toEqual(['2026-06-30', '2026-09-30', '2026-11-30', '2026-12-24']); });
});
describe('days typed into the search', () => {
  it.each([['24 aralık 2025', '2025-12-24'], ['24 ARALIK 2025', '2025-12-24'], ['Dec 24, 2025', '2025-12-24'], ['APRIL 3', '2026-04-03'], ['27 aralık', '2025-12-27'], ['24.12.2025', '2025-12-24'], ['2025-12-24', '2025-12-24'], ['dün', '2026-12-25'], ['2 yıl önce', '2024-12-26'], ['3 weeks ago', '2026-12-05'], ['29 şubat', '2024-02-29']])('%s', (q, d) => expect(parsePast(q, T)).toEqual(day(d)));
  it('months and memories', () => { expect(parsePast('aralık 2025', T)).toEqual({ kind: 'month', ym: '2025-12' }); expect(parsePast('Geçen ay', T)).toEqual({ kind: 'month', ym: '2026-11' }); expect(parsePast('Geçen yıl bugün', T)).toEqual({ kind: 'memories' }); });
  it.each(['resim', '31.02.2025', '45 aralık', '12 fırça', 'ara', '', 'constructor'])('not a day: %s', (q) => expect(parsePast(q, T)).toBeNull());
});
describe('words', () => {
  it('drops format marks', () => expect(plainWords('**Bugün** {c:#ff0000|{h:#fff|deniz}} [[page:ab|Atölye]]')).toBe('Bugün deniz Atölye'));
  it('finds #words, not colours or numbers', () => expect(hashWords(['#Deniz ve #ışık, #deniz', '{c:#ff0000|x} #12 a#b'])).toEqual(['Deniz', 'ışık']));
});
