// The iPhone widget: hands the next seven days (titles, times, colours) to the widget on this phone. Nothing leaves the device.
import { useEffect } from 'react';
import { registerPlugin } from '@capacitor/core';
import { platform } from './platform';
import { useCalendarRange, useProjects, useTasks } from './data';
import { addDays, dayKeyOf, daysBetween, endOfMonth, minutesOf, todayKey } from './dates';
import { useNavigate } from 'react-router-dom';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { QUESTIONS } from '../su19/questions';
import { TR as tr } from './i18n-tr';
import { getLang } from './i18n';
import { OPEN_STATUSES, type Task } from './types';
import { enYeni, renkOfTask, renkOfText, yeniBitti } from '../su19/life';
import { PAL } from '../su19/pal';
import { dayOrder } from '../su19/Eser';
import { groundJpeg } from '../su19/engine';
import { useNfts, type Nft } from './nft';
import { getPref, setPref } from './prefs';

/** her artwork in its full copy (the small one was blurred in a large widget); the very heavy ones and those without a copy come small */
const agir = 2.5e6;
async function getir(a: Nft): Promise<ImageBitmap> {
  if (a.full) try { const r = await fetch(a.full); if (r.ok && +(r.headers.get('content-length') ?? 0) < agir) return await createImageBitmap(await r.blob()); void r.body?.cancel(); } catch { /* the small one then */ }
  return createImageBitmap(await (await fetch(a.thumb!)).blob());
}
/** sixteen of her artworks for today, as sharp as the largest widget can show them, kept on this phone */
async function pictures(list: Nft[]) {
  const out: { n: string; b: string }[] = [];
  for (const a of list) {
    try {
      const im = await getir(a), k = Math.min(1, 960 / Math.min(im.width, im.height), 1300 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); im.close(); out.push({ n: a.name, b: c.toDataURL('image/jpeg', 0.88).split(',')[1] });
    } catch { /* this one stays out today */ }
    if (out.length === 16) break;
  }
  return out;
}

/** ticked or written in a widget or on the lock screen (ios/App/Ortak/Isler.swift); gitti = the phone has already sent it */
interface Disarida { id: string; tur: 'bitti' | 'geri' | 'yeni' | 'sil' | 'silgeri' | 'yarin' | 'yaringeri'; gorev: string; uid: string; ad: string; an: number; gun: string; bas: string; son: string; gitti: boolean }
const Bridge = registerPlugin<{ set(o: { json: string }): Promise<void>; art(o: { items: { n: string; b: string }[] }): Promise<void>; duvar(o: { b: string }): Promise<void>; yol(): Promise<{ yol?: string }>; anahtar(o: { url: string; anon: string; jeton: string; uid: string; son: number }): Promise<void>; kuyruk(): Promise<{ isler: Disarida[] }>; kuyrukSil(o: { ids: string[] }): Promise<void>; addListener(n: 'yol' | 'kuyruk', f: () => void): Promise<{ remove: () => Promise<void> }> }>('WidgetBridge');
export const clearPhoneWidget = () => { if (platform === 'ios') void Bridge.set({ json: '' }).catch(() => undefined); };

let suruyor: Promise<void> | null = null;
/** takes over what happened outside the journal: sends what is still waiting, in order, reads the tasks anew, then lets go of it */
const devral = (qc: QueryClient) => (suruyor ??= (async () => {
  const uid = (await supabase.auth.getSession()).data.session?.user.id, { isler } = await Bridge.kuyruk(); if (!uid || !isler.length || !navigator.onLine) return;
  const ids: string[] = [];
  for (const o of isler) {
    if (!o.gitti && (!o.uid || o.uid === uid)) {
      const v = { due_date: o.gun || null, starts_at: o.bas || null, ends_at: o.son || null }, tasks = supabase.from('tasks');
      const { error } = await (o.tur === 'yeni' ? tasks.upsert({ id: o.gorev, title: o.ad, ...v }, { onConflict: 'id', ignoreDuplicates: true })
        : o.tur === 'yarin' ? supabase.rpc('postpone_task', { p_id: o.gorev, p_due: v.due_date, p_starts: v.starts_at, p_ends: v.ends_at })
        : o.tur === 'yaringeri' ? tasks.update(v).eq('id', o.gorev)
        : o.tur === 'sil' || o.tur === 'silgeri' ? tasks.update({ deleted_at: o.tur === 'sil' ? new Date(o.an * 1000).toISOString() : null }).eq('id', o.gorev)
        : supabase.rpc(o.tur === 'bitti' ? 'complete_task' : 'uncomplete_task', { p_id: o.gorev }));
      if (error) break; // it stays on the phone and is tried again
    }
    ids.push(o.id);
  }
  if (!ids.length) return;
  await qc.refetchQueries({ queryKey: ['tasks'] }, { throwOnError: true }); ['cal', 'year', 'progress'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
  await new Promise((r) => setTimeout(r, 600)); // the new list goes to the widget first
  await Bridge.kuyrukSil({ ids });
})().catch(() => undefined).finally(() => { suruyor = null; }));

export function PhoneWidget() {
  const today = todayKey(), cal = useCalendarRange(today, addDays(today, 6)), ayBas = `${today.slice(0, 7)}-01`, ay = useCalendarRange(ayBas, endOfMonth(today)), tasks = useTasks(), projects = useProjects();
  const ready = cal.data && tasks.data;
  // a widget was touched: open its page
  const nav = useNavigate();
  useEffect(() => { const go = () => void Bridge.yol().then((d) => { if (d.yol?.startsWith('/')) nav(d.yol); }).catch(() => undefined); go(); const l = Bridge.addListener('yol', go); return () => { void l.then((x) => x.remove()); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const qc = useQueryClient();
  useEffect(() => {
    const al = () => { if (!document.hidden) void devral(qc); }, l = Bridge.addListener('kuyruk', al);
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (s?.expires_at) void Bridge.anahtar({ url: import.meta.env.VITE_SUPABASE_URL as string, anon: import.meta.env.VITE_SUPABASE_ANON_KEY as string, jeton: s.access_token, uid: s.user.id, son: s.expires_at }).catch(() => undefined); });
    al(); document.addEventListener('visibilitychange', al); addEventListener('online', al);
    return () => { data.subscription.unsubscribe(); document.removeEventListener('visibilitychange', al); removeEventListener('online', al); void l.then((x) => x.remove()); };
  }, [qc]);
  const marks: Record<string, string[]> = {}, mark = (d: string, c: string) => { const m = (marks[d] ??= []); if (d.startsWith(today.slice(0, 7)) && m.length < 3 && !m.includes(c)) m.push(c); };
  if (ready) { ay.data?.events.forEach((e) => mark(dayKeyOf(e.starts_at), PAL[renkOfText(e.title) ?? 'insan'][2])); tasks.data!.forEach((t) => { if (t.due_date && OPEN_STATUSES.includes(t.status)) mark(t.due_date, PAL[renkOfTask(t, projects.data)][2]); }); }
  const satir = (t: Task) => ({ id: t.id, t: t.title, a: 0, c: PAL[renkOfTask(t, projects.data)].slice(0, 3), v: { gun: t.due_date, bas: t.starts_at, son: t.ends_at }, y: Date.parse(t.created_at) / 1000 });
  const isler = ready ? tasks.data!.filter((t) => OPEN_STATUSES.includes(t.status) && !t.parent_task_id && (!t.due_date || t.due_date <= today)).sort(enYeni).slice(0, 60).map(satir) : [];
  const bitti = ready ? tasks.data!.filter((t) => !t.parent_task_id && yeniBitti(t)).sort(enYeni).slice(0, 40).map((t) => ({ ...satir(t), b: Date.parse(t.completed_at!) / 1000 })) : [];
  const soru = Array.from({ length: 7 }, (_, i) => { const q = QUESTIONS[Math.abs(daysBetween('2026-01-01', addDays(today, i))) % QUESTIONS.length]; return getLang() === 'tr' ? tr[q] ?? q : q; });
  const json = ready ? JSON.stringify({ lang: getLang(), tasks: isler, bitti, marks, q: soru, days: Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i), open = tasks.data!.filter((t) => OPEN_STATUSES.includes(t.status));
    const due = open.filter((t) => t.due_date && t.due_date <= day);
    const items = [
      ...cal.data!.events.filter((e) => !e.all_day && dayKeyOf(e.starts_at) === day).map((e) => ({ t: e.title, a: minutesOf(e.starts_at), c: PAL[renkOfText(e.title) ?? 'insan'].slice(0, 3) })),
      ...open.filter((t) => t.starts_at && dayKeyOf(t.starts_at) === day).map((t) => ({ t: t.title, a: minutesOf(t.starts_at!), c: PAL[renkOfTask(t, projects.data)].slice(0, 3) })),
    ].sort((a, b) => a.a - b.a).slice(0, 12);
    return { day, items, left: due.length, first: due.find((t) => !t.starts_at)?.title ?? null };
  }) }) : '';
  useEffect(() => { if (json) void Bridge.set({ json }).catch(() => undefined); }, [json]);
  // the wallpaper, so the glass of the widgets has something of hers to bend
  useEffect(() => groundJpeg((b) => { const iz = `${b.length}:${b.slice(5000, 5040)}:${b.slice(-60, -20)}`; if (getPref('widget-duvar', '') !== iz) void Bridge.duvar({ b }).then(() => setPref('widget-duvar', iz)).catch(() => undefined); }), []);
  const arts = useNfts().data?.items;
  useEffect(() => {
    const iz = `${today}:2`; if (!arts?.length || getPref('widget-art', '') === iz) return; // 2 = their size: raise it when it changes
    const t = setTimeout(async () => { const items = await pictures(dayOrder(arts).slice(0, 24)); if (items.length) await Bridge.art({ items }).then(() => setPref('widget-art', iz)).catch(() => undefined); }, 6000);
    return () => clearTimeout(t);
  }, [arts, today]);
  return null;
}
