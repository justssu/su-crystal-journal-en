import { describe, expect, it } from 'vitest';
import { buildRule, describeRule, nextOccurrence, occurrences, parseRule } from '../../src/lib/rrule';

describe('rrule', () => {
  it('parses and rebuilds a rule', () => {
    const r = parseRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE');
    expect(r).toEqual({ freq: 'WEEKLY', interval: 2, byday: [{ n: null, d: 0 }, { n: null, d: 2 }], bymonthday: null });
    expect(buildRule(r!)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE');
  });

  it('rejects empty or invalid rules', () => {
    expect(parseRule(null)).toBeNull();
    expect(parseRule('')).toBeNull();
    expect(parseRule('INTERVAL=2')).toBeNull();
    expect(nextOccurrence('nonsense', '2026-12-04')).toBeNull();
  });

  it('daily: next day', () => {
    expect(nextOccurrence('FREQ=DAILY', '2026-12-31')).toBe('2027-01-01');
    expect(nextOccurrence('FREQ=DAILY;INTERVAL=3', '2026-12-04')).toBe('2026-12-07');
  });

  it('weekly on chosen weekdays', () => {
    // 2026-12-04 is a Friday → next Monday is 12-07
    expect(nextOccurrence('FREQ=WEEKLY;BYDAY=MO,WE', '2026-12-04')).toBe('2026-12-07');
    expect(occurrences('FREQ=WEEKLY;BYDAY=MO,WE', '2026-12-04', '2026-12-04', '2026-12-20')).toEqual(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']);
  });

  it('monthly on the 31st falls back to the last day of short months', () => {
    expect(nextOccurrence('FREQ=MONTHLY;BYMONTHDAY=-1', '2027-01-31')).toBe('2027-02-28');
  });

  it('monthly on the last Friday', () => {
    expect(nextOccurrence('FREQ=MONTHLY;BYDAY=-1FR', '2026-12-04')).toBe('2026-12-25');
  });

  it('yearly keeps the date', () => {
    expect(nextOccurrence('FREQ=YEARLY', '2026-12-04')).toBe('2027-12-04');
  });

  it('describes rules in English', () => {
    expect(describeRule(null)).toBe('No repeat');
    expect(describeRule('FREQ=DAILY')).toBe('Every day');
    expect(describeRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE')).toBe('Every 2 weeks on Mon, Wed');
    expect(describeRule('FREQ=MONTHLY;BYDAY=-1FR')).toBe('Every month on the last Friday');
    expect(describeRule('FREQ=MONTHLY;BYMONTHDAY=-1')).toBe('Every month on the last day');
  });
});
