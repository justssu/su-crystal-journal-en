import { describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/react', () => ({ init: vi.fn(), setUser: vi.fn(), addBreadcrumb: vi.fn(), captureException: vi.fn(), browserTracingIntegration: vi.fn() }));
const { screenName, scrub, writeEvent } = await import('../../src/lib/telemetry');

describe('telemetry privacy', () => {
  it('removes emails and tokens', () => {
    expect(scrub('failed for su@example.com')).toBe('failed for [email]');
    expect(scrub('/x?token=abc123&y=1')).toBe('/x?token=[redacted]&y=1');
    expect(scrub('Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk')).toBe('Bearer [jwt]');
  });

  it('turns personal parts of a screen path into placeholders', () => {
    expect(screenName('/day/2026-12-04')).toBe('/day/:date');
    expect(screenName('/opportunities/3f2b8c1a-1234-4abc-9def-0123456789ab')).toBe('/opportunities/:id');
    expect(screenName('/projects/my-secret-show/tasks')).toBe('/projects/:slug/tasks');
    expect(screenName('/calendar/month')).toBe('/calendar/month');
  });

  it('names writes without reading their content', () => {
    const u = 'https://x.supabase.co/rest/v1/';
    expect(writeEvent(`${u}tasks`, 'POST', '{"title":"secret"}')).toBe('tasks_created');
    expect(writeEvent(`${u}tasks?id=eq.1`, 'PATCH', '{"deleted_at":"2026-12-04T10:00:00Z"}')).toBe('tasks_deleted');
    expect(writeEvent(`${u}tasks?id=eq.1`, 'PATCH', '{"deleted_at":null}')).toBe('tasks_restored');
    expect(writeEvent(`${u}tasks?id=eq.1`, 'PATCH', '{"title":"x"}')).toBeNull();
    expect(writeEvent(`${u}pages?on_conflict=id`, 'POST', '[]')).toBeNull(); // autosave upsert
    expect(writeEvent(`${u}profiles?id=eq.1`, 'PATCH', '{}')).toBeNull();
    expect(writeEvent(`${u}rpc/complete_task`, 'POST', '{}')).toBe('rpc_complete_task');
    expect(writeEvent(`${u}rpc/trash_list`, 'POST', '{}')).toBeNull();
  });
});
