// NFT eserleri: tek kaynak public/collections.json (orijinal dosyalar IPFS/Arweave/OpenSea'de kalır, uygulamada kopya tutulmaz).
// Her koleksiyon gerçek bir proje olur (slug: koleksiyon-<slug>);artworks başına sayfalar o projenin sayfalarıdır (pages.artwork_key).
import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useAllPages, useProfile, useProjects } from './data';
import { usePrefsWriter } from './ui';
import { assetBase } from './platform';
import type { Project } from './types';

export interface Nft { c: string; contract: string; tokenId: string; name: string; description: string; thumb: string | null; original: string | null; video: string | null; file: string | null; opensea: string; superrare: string | null;
  /** copies stored in this site (scripts/fetch_nft_images.py): full resolution + 480 px preview */ lf?: string | null; lt?: string | null; full?: string | null; thumbRemote?: string | null }
interface Col { name: string; slug: string; description: string }
export interface NftData { collections: Col[]; items: Nft[] }

/**
 * The built-in NFT collections (public/collections.json) belong to the app's original artist. They show only for an account
 * that already has its collection projects or turned them on (ui_prefs.nft_builtin); every new user starts without them.
 */
export function useNftEnabled() {
  const flag = useProfile().data?.ui_prefs?.nft_builtin;
  const projects = useProjects();
  if (flag === false) return false;
  return flag === true || !!projects.data?.some((p) => p.slug.startsWith('koleksiyon-'));
}
export function useNfts() {
  const on = useNftEnabled();
  return useQuery({ queryKey: ['nft-data', 'local-v4', on], staleTime: 6 * 3600_000, queryFn: async (): Promise<NftData> => {
    if (!on) return { collections: [], items: [] };
    const d: NftData = await (await fetch(`${location.protocol === 'su:' ? '/' : import.meta.env.BASE_URL}collections.json`, { cache: 'no-cache' })).json();
    // use the copies stored in this site first (fast everywhere, kept on the device); remote URLs stay as fallback
    const base = assetBase; // native app: images come from the website, not the app bundle
    d.items.forEach((i) => { i.thumbRemote = i.thumb; if (i.lt) i.thumb = base + i.lt; else if (i.lf) i.thumb = base + i.lf; /* no stored preview: the stored full copy (the remote preview may be gone) */ if (i.lf) i.full = base + i.lf; });
    const n = new Map<string, number>(); d.items.forEach((i) => n.set(i.c, (n.get(i.c) ?? 0) + 1));
    d.collections.sort((a, b) => (n.get(b.slug) ?? 0) - (n.get(a.slug) ?? 0));
    return d;
  } });
}
export const artKey = (n: Pick<Nft, 'contract' | 'tokenId'>) => `${n.contract.toLowerCase()}-${n.tokenId}`;
export const projectSlug = (colSlug: string) => `koleksiyon-${colSlug}`;
export const isCollectionProject = (p: Project) => p.slug.startsWith('koleksiyon-');

/** Collection projects get a cover and an icon picked at random from their own artworks (stable per project; "Shuffle" picks again). */
export function useCollectionArt() {
  const nfts = useNfts().data;
  const ui = useProfile().data?.ui_prefs;
  const write = usePrefsWriter();
  const art = (p: Project): { cover: string; coverFull: string; icon: string } | null => {
    if (!isCollectionProject(p) || !nfts) return null;
    const slug = p.slug.replace('koleksiyon-', '');
    const list = nfts.items.filter((n) => n.c === slug && n.thumb);
    if (!list.length) return null;
    const seed = ui?.cover_seed?.[p.id] ?? 0;
    let h = 2166136261; for (const ch of `${p.id}:${seed}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const a = list[(h >>> 0) % list.length], b = list.length > 1 ? list[((h >>> 8) + 1) % list.length] : a;
    const ic = b === a && list.length > 1 ? list[((h >>> 0) + 1) % list.length] : b;
    return { cover: a.thumb!, coverFull: a.full ?? a.thumb!, icon: ic.thumb! };
  };
  const shuffle = (id: string) => write((u) => ({ ...u, cover_seed: { ...(u.cover_seed ?? {}), [id]: ((u.cover_seed?.[id] ?? 0) + 1) % 100000 } }));
  return { art, shuffle };
}
const COLORS = ['#E2558C', '#1FA9A6', '#F28A5C', '#9B6FE0', '#5AA9E6', '#D4A017'];

/** Her koleksiyon için bir proje yoksa bir kez oluşturur (idempotent). */
export function useEnsureCollectionProjects() {
  const nfts = useNfts();
  const projects = useProjects();
  const qc = useQueryClient();
  const busy = useRef(false);
  useEffect(() => {
    if (busy.current || !nfts.data || !projects.data) return;
    const have = new Set(projects.data.map((p) => p.slug));
    const missing = nfts.data.collections.filter((c) => !have.has(projectSlug(c.slug)));
    if (!missing.length) return;
    busy.current = true;
    (async () => {
      for (const [i, c] of missing.entries()) {
        await supabase.from('projects').insert({ title: c.name, slug: projectSlug(c.slug), status: 'active', priority: 'medium', color: COLORS[i % COLORS.length], icon: '🖼️', description: c.description?.replace(/\s+/g, ' ').slice(0, 500) || null });
      }
      qc.invalidateQueries({ queryKey: ['projects'] });
    })().finally(() => { busy.current = false; });
  }, [nfts.data, projects.data, qc]);
}

export function useArtworkPages(key: string | undefined) {
  const pages = useAllPages();
  return (pages.data ?? []).filter((p) => key && p.artwork_key === key);
}

async function fetchOriginal(n: Nft, video = false) {
  const url = (video ? n.video : n.original) ?? n.original;
  if (!url) throw new Error('No original file URL');
  const r = await fetch(url);
  if (!r.ok) throw new Error('Could not download the original file');
  const blob = await r.blob();
  const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'video/mp4': 'mp4', 'video/quicktime': 'mov' } as Record<string, string>)[blob.type] ?? (url.split('.').pop()?.slice(0, 4) || 'jpg');
  return { blob, name: `${n.name.replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim()} [${n.tokenId.slice(-6)}].${ext}` };
}
/** a work as a file, from the copy kept in the journal when there is one */
export async function eserDosya(n: Nft): Promise<File> {
  const u = displayUrl(n) ?? n.thumb; if (!u) throw new Error('No original file URL');
  const r = await fetch(u); if (!r.ok) throw new Error('Could not download the original file');
  const b = await r.blob(); return new File([b], `${artKey(n)}.${b.type.split('/')[1]?.replace('jpeg', 'jpg').replace(/\W.*/, '') || 'webp'}`, { type: b.type || 'image/webp' });
}
function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
/** Orijinal dosyayı cihaza indirir (CORS engeli olursa yeni sekmede açar). */
export async function saveOriginal(n: Nft, video = false) {
  try { const { blob, name } = await fetchOriginal(n, video); saveBlob(blob, name); return 'saved' as const; }
  catch { window.open((video ? n.video : n.original) ?? n.opensea, '_blank'); return 'opened' as const; }
}
/** Share metninin en başına eser adını ekler (zaten başındaysa tekrarlamaz). */
export function withWorkName(text: string, names: string[]) {
  const uniq = [...new Set(names.map((x) => x.trim()).filter(Boolean))];
  const head = uniq.filter((x) => !text.trimStart().toLocaleLowerCase('en').startsWith(x.toLocaleLowerCase('en')));
  return head.length ? `${head.join(' · ')}\n\n${text}`.trim() : text;
}
/** Metindeki OpenSea/SuperRare bağlantılarından eserleri bulur. */
export function worksInLinks(links: string[], items: Nft[]) {
  const has = (u: string | null) => !!u && links.some((l) => l.includes(u) || u.includes(l));
  return items.filter((n) => has(n.opensea) || has(n.superrare));
}
const shareText = (n: Nft, extra = '') => withWorkName(extra, [n.name]);
/** Telefonda paylaş menüsü (orijinal dosyayla); bilgisayarda görsel panoya kopyalanır ve X/Instagram açılır: Cmd+V ile yapıştır. Metnin başına eser adı otomatik eklenir. */
export async function shareOriginal(n: Nft, extra = '', platform: 'x' | 'instagram' = 'x'): Promise<'sheet' | 'clipboard' | 'intent'> {
  const text = shareText(n, extra);
  const url = n.superrare ?? n.opensea;
  if (platform === 'instagram') { try { await navigator.clipboard.writeText(text); } catch { /* yok say */ } }
  try {
    const { blob, name } = await fetchOriginal(n);
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: platform === 'x' ? text : undefined }); return 'sheet'; }
  } catch (x) { if ((x as Error).name === 'AbortError') throw x; }
  let copied = false;
  if (platform === 'x') { try { await copyImage(n); copied = true; } catch { /* panoya konamazsa yalnız metin */ } }
  if (platform === 'instagram') { window.open('https://www.instagram.com/', '_blank', 'noopener'); return 'intent'; }
  window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
  return copied ? 'clipboard' : 'intent';
}

/** Orijinal görseli panoya koyar (Cmd+V ile X/Instagram'a yapıştırılır). Tarayıcı yalnız PNG kabul ettiği için gerekirse PNG'ye çevrilir. */
export async function copyImage(n: Nft): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') throw new Error('This browser can’t put images on the clipboard');
  const item = new ClipboardItem({ 'image/png': (async () => {
    const { blob } = await fetchOriginal(n);
    if (blob.type === 'image/png') return blob;
    if (!blob.type.startsWith('image/') || blob.type === 'image/gif') throw new Error('This file type can’t be copied to the clipboard; use Save original');
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d')!.drawImage(bmp, 0, 0);
    return new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Image could not be prepared'))), 'image/png'));
  })() });
  await navigator.clipboard.write([item]);
}

/** Full-resolution image for the viewer, from the fastest source: a fast CDN original as is, otherwise the CDN's
 *  full-size (no downscaling, "fit=scale-down") AVIF/WebP at quality 95 — same pixels as the original, a fraction of the bytes.
 *  Slow IPFS originals are only the last resort. Every image is kept on the device by the service worker after the first view. */
export function displayUrl(n: Nft): string | null {
  if (n.full) return n.full;
  const o = n.original ?? '', t = n.thumbRemote ?? n.thumb ?? '';
  if (/^https:\/\/(raw2\.seadn\.io|i2c\.seadn\.io)\//.test(o)) return o;
  if (/nft2-cdn\.alchemy\.com\/cdn-cgi\/image\//.test(t)) return t.replace(/cdn-cgi\/image\/[^/]+/, 'cdn-cgi/image/width=8000,height=8000,fit=scale-down,format=auto,quality=95');
  if (/^https:\/\/nft2-cdn\.alchemy\.com\//.test(o)) return o;
  return o || t || null;
}
