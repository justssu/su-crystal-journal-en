// Small copies of her own photos for the little frames: originals are several MB, so the first look makes a 520 px copy
// that stays on this device (Cache Storage, wiped with the account's other local data).
import { signedUrl } from './data';
const SMALL = 'su-small';
const made = new Map<string, Promise<string>>();
export function smallPhoto(path: string): Promise<string> {
  let p = made.get(path); if (p) return p;
  p = (async () => {
    const key = `/__small/${encodeURIComponent(path)}`, box = 'caches' in window ? await caches.open(SMALL).catch(() => null) : null;
    const kept = await box?.match(key); if (kept) return URL.createObjectURL(await kept.blob());
    const url = await signedUrl(path); if (!url) throw new Error('no link');
    const r = await fetch(url); if (!r.ok) throw new Error(String(r.status));
    const im = await createImageBitmap(await r.blob()), k = Math.min(1, 520 / Math.min(im.width, im.height)), c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); im.close();
    const b = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('no copy'))), 'image/jpeg', 0.86));
    await box?.put(key, new Response(b, { headers: { 'content-type': 'image/jpeg' } })).catch(() => undefined);
    return URL.createObjectURL(b);
  })();
  made.set(path, p); p.catch(() => made.delete(path)); return p;
}
