import { describe, expect, it } from 'vitest';
import { parseDateText } from '../../src/lib/dateParse';

const TODAY = '2026-12-04'; // Friday

describe('parseDateText (TR + EN)', () => {
  it.each([
    ['today', '2026-12-04', null],
    ['bugün', '2026-12-04', null],
    ['tomorrow', '2026-12-05', null],
    ['yarın 10:00', '2026-12-05', '10:00'],
    ['tomorrow 3pm', '2026-12-05', '15:00'],
    ['next friday', '2026-12-11', null],
    ['haftaya salı', '2026-12-08', null],
    ['12 aralık', '2026-12-12', null],
    ['dec 12 2027', '2027-12-12', null],
    ['2026-12-20', '2026-12-20', null],
  ])('%s', (text, day, time) => {
    const r = parseDateText(text, TODAY);
    expect(r?.day).toBe(day);
    expect(r?.time ?? null).toBe(time);
  });

  it('returns null for plain text', () => {
    expect(parseDateText('', TODAY)).toBeNull();
    expect(parseDateText('buy flowers', TODAY)).toBeNull();
  });
});
