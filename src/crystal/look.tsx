// Kişiselleştirme: profil fotoğrafı ve arkaplan görseli. Files 'files' kovasında <uid>/ui/ altında, yolları profiles.ui_prefs'te.
// Arkaplan yüklenirken otomatik boyutlanır (en çok 2560 px, webp); ekranda her cihazda "cover" + akıllı odakla çizilir.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { signedUrl, useProfile, useUpdateProfile } from '../lib/data';
import { supabase } from '../lib/supabase';
import { setPref } from '../lib/prefs';
import { setGround } from '../su19/engine';
import { defaultGround, setSiyah, siyah, siyahGround } from '../su19/ground';
import { karart } from '../su19/night';

/** the picture behind the notebook: her own, or the soft sky of the new design */
let want = '';
function setBackground(url: string | null) {
  want = url ?? ''; if (siyah()) { setGround(siyahGround()); return; }
  if (!url) { setGround(defaultGround()); return; }
  const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (want === url) setGround(im); };
  im.onerror = () => { fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((b) => { if (want === url) setGround(b); }).catch(() => { if (want === url) setGround(defaultGround()); }); };
  im.src = url;
}
setGround(siyah() ? siyahGround() : defaultGround()); karart();
/** plain black on or off, on this device */
export function useSiyah(): [boolean, (v: boolean) => void] { const [on, set] = useState(siyah); return [on, (v) => { if (v === on) return; const u = want; setSiyah(v); set(v); karart(); setBackground(u || null); }]; }

async function toWebp(file: File, max: number, square: boolean): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0;
  if (square) { const m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m; }
  const k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d')!.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Image could not be processed'))), 'image/webp', square ? 0.9 : 0.86));
}

export function useLookUpload() {
  const profile = useProfile();
  const update = useUpdateProfile();
  return async (kind: 'avatar' | 'bg', file: File | null) => {
    const ui = profile.data?.ui_prefs ?? {};
    if (!file) { await update.mutateAsync({ ui_prefs: { ...ui, [kind]: null } }); if (kind === 'bg') setPref('bgCustom', '0'); return; }
    const blob = await toWebp(file, kind === 'avatar' ? 320 : 2560, kind === 'avatar');
    const { data: u } = await supabase.auth.getUser();
    const path = `${u.user!.id}/ui/${kind}-${Date.now()}.webp`;
    const up = await supabase.storage.from('files').upload(path, blob, { contentType: 'image/webp', upsert: true });
    if (up.error) throw up.error;
    const hk = kind === 'bg' ? 'bg_history' : 'avatar_history';
    await update.mutateAsync({ ui_prefs: { ...ui, [kind]: path, [hk]: [path, ...(ui[hk] ?? []).filter((x) => x !== path)].slice(0, 200) } });
    if (kind === 'bg') setPref('bgCustom', '1');
  };
}

export function useLookUrl(kind: 'avatar' | 'bg') {
  const path = useProfile().data?.ui_prefs?.[kind] ?? null;
  return useQuery({ queryKey: ['look', path], enabled: !!path, staleTime: 45 * 60_000, queryFn: () => (/^https?:/.test(path!) ? Promise.resolve(path!) : signedUrl(path!)) }).data ?? null;
}

// ── Current background, cached on the device so the app opens with it (not the old castle picture) ──
const BG_CACHE = 'su-bg', BG_KEY = '/__bg/current';
let bootPath: string | null = null;
/** Called once at start-up (main.tsx), before sign-in: shows the last background straight from the device cache. */
export async function bootBackground() {
  try {
    if (!('caches' in window)) return;
    const r = await (await caches.open(BG_CACHE)).match(BG_KEY);
    if (!r) return;
    bootPath = decodeURIComponent(r.headers.get('x-path') ?? '');
    const u = URL.createObjectURL(await r.blob());
    setBackground(u);
  } catch { /* no cache */ }
}
async function cacheBackground(path: string | null, url: string | null) {
  try {
    if (!('caches' in window)) return;
    const c = await caches.open(BG_CACHE);
    if (!path || !url) { await c.delete(BG_KEY); return; }
    const res = await fetch(url);
    if (!res.ok) return;
    await c.put(BG_KEY, new Response(await res.blob(), { headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'image/webp', 'x-path': encodeURIComponent(path) } }));
    bootPath = path;
  } catch { /* offline */ }
}

/** Shell'de bir kez: özel arkaplanı sahneye ve CSS yedeğine uygular. */
export function useApplyBackground() {
  const profile = useProfile();
  const path = profile.data?.ui_prefs?.bg ?? null;
  const url = useLookUrl('bg');
  useEffect(() => {
    if (!profile.data) return;
    if (!path) { setPref('bgCustom', '0'); setBackground(null); void cacheBackground(null, null); return; }
    setPref('bgCustom', '1');
    if (!url) return;
    setBackground(url);
    if (path !== bootPath) void cacheBackground(path, url);
  }, [profile.data, path, url]);
}

/** Every background / profile photo ever used: uploads (kept in storage) + artwork / web images from the history. Newest first. */
export function useLookGallery(kind: 'avatar' | 'bg' = 'bg') {
  const ui = useProfile().data?.ui_prefs;
  const history = (kind === 'bg' ? ui?.bg_history : ui?.avatar_history) ?? [];
  const cur = ui?.[kind] ?? null;
  return useQuery({
    queryKey: ['look-gallery', kind, history.length, cur],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const dir = `${u.user!.id}/ui`, pre = `${kind}-`;
      const { data, error } = await supabase.storage.from('files').list(dir, { limit: 500, search: pre, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      const paths = (data ?? []).filter((f) => f.name.startsWith(pre)).map((f) => `${dir}/${f.name}`);
      const all = [...new Set([...(cur ? [cur] : []), ...paths, ...history])];
      const storagePaths = all.filter((p) => !/^https?:/.test(p));
      const signed = storagePaths.length ? (await supabase.storage.from('files').createSignedUrls(storagePaths, 3600)).data ?? [] : [];
      const urlOf = new Map(signed.map((x) => [x.path, x.signedUrl]));
      return all.map((p) => ({ path: p, url: /^https?:/.test(p) ? p : urlOf.get(p) ?? null })).filter((x) => x.url) as { path: string; url: string }[];
    },
  });
}

