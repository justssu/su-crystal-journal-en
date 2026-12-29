import { describe, expect, it } from 'vitest';
import { comingDays, repeatsOf } from '../../src/lib/repeats';
import { occurrences } from '../../src/lib/rrule';
import type { Task } from '../../src/lib/types';

let n = 0;
const task = (o: Partial<Task> & { planned_due?: string }) => ({ id: `t${++n}`, title: 'x', status: 'todo', rrule: 'FREQ=DAILY', due_date: null, starts_at: null, completed_at: null, parent_task_id: null, recurrence_parent: null, created_at: '2026-12-01T08:00:00Z', ...o }) as Task;
const done = (day: string, o: Partial<Task> & { planned_due?: string } = {}) => task({ status: 'done', due_date: day, completed_at: `${day}T09:00:00Z`, ...o });
const T = '2026-12-24'; // Thursday

describe('repeats', () => {
  it('a missed daily repeat is simply today’s, once', () => {
    const [r, ...rest] = repeatsOf([task({ due_date: '2026-12-20' })], T);
    expect(rest).toHaveLength(0); expect(r.state).toBe('today'); expect(r.next).toBe('2026-12-25');
    expect(r.times.map((t) => t.kept)).toEqual([false, false, false, false, false]); expect(r.times[4].open).toBe(true);
  });
  it('done today stays, with the next copy named', () => {
    const a = done(T, { id: 'a' }), b = task({ due_date: '2026-12-25', recurrence_parent: 'a' }), [r] = repeatsOf([b, a], T);
    expect(r).toMatchObject({ state: 'done', next: '2026-12-25' }); expect(r.done!.id).toBe('a'); expect(r.times.at(-1)).toMatchObject({ day: T, kept: true });
  });
  it('a weekly repeat is not due and not missed on other days', () => {
    const a = done('2026-12-21', { id: 'w', rrule: 'FREQ=WEEKLY' }), b = task({ due_date: '2026-12-28', recurrence_parent: 'w', rrule: 'FREQ=WEEKLY' }), [r] = repeatsOf([a, b], T);
    expect(r).toMatchObject({ state: 'later', next: '2026-12-28' }); expect(r.times).toEqual([{ day: '2026-12-21', kept: true }]);
  });
  it('a missed weekly repeat waits once, since its last day', () => {
    const [r] = repeatsOf([task({ due_date: '2026-12-07', rrule: 'FREQ=WEEKLY' })], T);
    expect(r).toMatchObject({ state: 'waiting', since: '2026-12-21' }); expect(r.times.map((t) => t.day)).toEqual(['2026-12-07', '2026-12-14', '2026-12-21']);
  });
  it('done late still keeps the time; done early counts for its planned day', () => {
    const late = done('2026-12-16', { id: 'w', rrule: 'FREQ=WEEKLY' }), early = done('2026-12-20', { rrule: 'FREQ=WEEKLY', recurrence_parent: 'w', planned_due: '2026-12-21' }), next = task({ due_date: '2026-12-28', recurrence_parent: 'w', rrule: 'FREQ=WEEKLY' });
    late.due_date = '2026-12-14'; expect(repeatsOf([late, early, next], T)[0].times.map((t) => t.kept)).toEqual([true, true]);
  });
  it('a rule that was taken away no longer repeats', () => { expect(repeatsOf([done('2026-12-20', { id: 'z' }), task({ rrule: null, recurrence_parent: 'z', due_date: T })], T)).toHaveLength(0); });
  it('the calendar never piles missed days up', () => {
    expect(comingDays(task({ due_date: '2026-12-20' }), '2026-12-18', '2026-12-26', T, occurrences)).toEqual([T, '2026-12-25', '2026-12-26']);
    expect(comingDays(task({ due_date: '2026-12-21', rrule: 'FREQ=WEEKLY' }), '2026-12-18', '2027-01-05', T, occurrences)).toEqual(['2026-12-28', '2027-01-04']);
  });
});
