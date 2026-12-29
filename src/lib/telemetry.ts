// Crash reports (Sentry) + anonymous usage statistics (PostHog).
// Both are OFF until their key is set in .env (VITE_SENTRY_DSN, VITE_POSTHOG_KEY), so dev/test builds send nothing.
// Privacy: no email, no journal text, no titles are ever sent — only the account's random id, the screen (ids/dates
// replaced by :id / :date) and event names such as "tasks_created". Crash reports are on by default (user can turn
// them off); usage statistics need the user's "Allow" (consent card on Home / Settings → Account).
import * as Sentry from '@sentry/react';

type PH = typeof import('posthog-js').default;

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const PH_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const PH_HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || 'https://eu.i.posthog.com';

const K_CRASH = 'su-crash-reports'; // 'off' = user turned crash reports off
const K_STATS = 'su-analytics'; // 'yes' | 'no' | missing = not asked yet

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};

export const telemetryAvailable = { crash: !!SENTRY_DSN, stats: !!PH_KEY };
export const crashReportsOn = () => !!SENTRY_DSN && ls.get(K_CRASH) !== 'off';
export const statsChoice = (): 'yes' | 'no' | null => { const v = ls.get(K_STATS); return v === 'yes' || v === 'no' ? v : null; };

/** Removes anything that looks like personal data from a string (emails, long tokens). */
export function scrub(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(access_token|refresh_token|token|apikey|key)=([^&\s#]+)/gi, '$1=[redacted]')
    .replace(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, '[jwt]');
}

/** Screen name without personal parts: /day/2026-12-04 → /day/:date, /projects/my-show/tasks → /projects/:slug/tasks. */
export function screenName(path: string): string {
  return path
    .replace(/\/\d{4}-\d{2}-\d{2}(?=\/|$)/g, '/:date')
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi, '/:id')
    .replace(/^\/(projects|collections)\/[^/]+/, '/$1/:slug')
    .replace(/^\/summary\/[^/]+/, '/summary/:period');
}

let sentryStarted = false;
function startSentry() {
  if (sentryStarted || !crashReportsOn()) return;
  sentryStarted = true;
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: import.meta.env.MODE,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    release: (import.meta.env.VITE_APP_VERSION as string | undefined) || undefined,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.1,
    ignoreErrors: ['ResizeObserver loop', 'Failed to fetch dynamically imported module', 'Importing a module script failed', 'AbortError', 'Load failed'],
    beforeSend(ev) {
      if (!crashReportsOn()) return null;
      if (ev.user) ev.user = { id: ev.user.id };
      if (ev.request?.url) ev.request.url = scrub(ev.request.url);
      if (ev.message) ev.message = scrub(ev.message);
      ev.exception?.values?.forEach((v) => { if (v.value) v.value = scrub(v.value); });
      return ev;
    },
    beforeBreadcrumb(b) {
      if (b.category === 'console' && b.level !== 'error') return null;
      if (b.message) b.message = scrub(b.message);
      if (b.data?.url) b.data.url = scrub(String(b.data.url));
      return b;
    },
  });
}

let ph: PH | null = null;
let phLoading: Promise<PH | null> | null = null;
function startStats(): Promise<PH | null> {
  if (!PH_KEY || statsChoice() !== 'yes') return Promise.resolve(null);
  if (ph) return Promise.resolve(ph);
  phLoading ??= import('posthog-js').then(({ default: p }) => {
    p.init(PH_KEY, {
      api_host: PH_HOST,
      autocapture: false, // never record clicks/text automatically
      capture_pageview: false, // sent by trackScreen with personal parts removed
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      person_profiles: 'identified_only',
      persistence: 'localStorage',
      mask_all_text: true,
      mask_all_element_attributes: true,
      ip: false,
      property_denylist: ['$current_url', '$pathname', '$referrer', '$initial_referrer', '$referring_domain', '$initial_referring_domain'],
    } as Parameters<PH['init']>[1]);
    ph = p;
    if (userId) p.identify(userId);
    return p;
  }).catch(() => null);
  return phLoading;
}

let userId: string | null = null;

export function initTelemetry() {
  startSentry();
  void startStats();
}

/** Called with the signed-in account id (or null on sign-out). Only the random id is shared, never the email. */
export function setTelemetryUser(id: string | null) {
  if (id === userId) return;
  userId = id;
  if (sentryStarted) Sentry.setUser(id ? { id } : null);
  if (ph) { if (id) ph.identify(id); else ph.reset(); }
}

export function setCrashReports(on: boolean) {
  ls.set(K_CRASH, on ? 'on' : 'off');
  if (on) startSentry();
}

export function setStats(on: boolean) {
  ls.set(K_STATS, on ? 'yes' : 'no');
  if (on) void startStats().then((p) => p?.opt_in_capturing());
  else if (ph) { ph.opt_out_capturing(); ph.reset(); }
}

const last = new Map<string, number>();
function track(event: string, props?: Record<string, string | number | boolean>) {
  if (!ph || statsChoice() !== 'yes') return;
  const now = Date.now();
  if (now - (last.get(event) ?? 0) < 1500) return; // autosave bursts count once
  last.set(event, now);
  ph.capture(event, props);
}

export function trackScreen(path: string) {
  const screen = screenName(path);
  if (ph && statsChoice() === 'yes') ph.capture('$pageview', { screen, $current_url: `app://surreal${screen}` });
  if (sentryStarted) Sentry.addBreadcrumb({ category: 'navigation', message: screen });
}

export function reportError(error: unknown, extra?: Record<string, unknown>) {
  if (sentryStarted) Sentry.captureException(error, extra ? { extra } : undefined);
}

// Tables whose new / deleted rows are worth counting (no row content is read).
const TRACKED = /^(tasks|events|pages|projects|ideas|opportunities|contacts|artworks|files|templates|inbox_items|automations|saved_views|tags)$/;
const TRACKED_RPC = /^(complete_task|uncomplete_task|search_content|restore_item|set_positions)$/;

/** Turns a Supabase REST write into an anonymous event name: POST /rest/v1/tasks → "tasks_created". */
export function writeEvent(url: string, method: string, body: unknown): string | null {
  const m = /\/rest\/v1\/(rpc\/)?([a-z_]+)/.exec(url);
  if (!m) return null;
  const [, rpc, name] = m;
  if (rpc) return TRACKED_RPC.test(name) ? `rpc_${name}` : null;
  if (!TRACKED.test(name)) return null;
  if (method === 'POST' && !/on_conflict=/.test(url)) return `${name}_created`;
  if (method === 'PATCH' && typeof body === 'string' && /"deleted_at":"/.test(body)) return `${name}_deleted`;
  if (method === 'PATCH' && typeof body === 'string' && /"deleted_at":null/.test(body)) return `${name}_restored`;
  return null;
}

/** fetch wrapper for the Supabase client: counts writes, then passes the call on unchanged. */
export function trackingFetch(inner: typeof fetch): typeof fetch {
  return (input, init = {}) => {
    try {
      if (ph) {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const method = (init.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
        if (method !== 'GET' && method !== 'HEAD') { const ev = writeEvent(url, method, init.body); if (ev) track(ev); }
      }
    } catch { /* never break a save */ }
    return inner(input, init);
  };
}
