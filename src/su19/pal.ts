// Su19 colours (source: docs/tasarim/kaynak/pal.mjs). Every page wears its own colour.
export type Renk = 'atolye' | 'is' | 'beden' | 'insan' | 'ev' | 'ogren' | 'krom' | 'gece' | 'gul';
export const RENKLER: Renk[] = ['atolye', 'is', 'beden', 'insan', 'ev', 'ogren'];
export const PAL: Record<Renk, string[]> = {
  atolye: ['#3354e6', '#141a66', '#2a48d8', '#7aa8ff', '#e6ecff', '#4a74f0', '#1a2a94'],
  is: ['#f03020', '#5a0a10', '#d81c18', '#ff6a3c', '#ffd4d8', '#ff3c10', '#8a0c18'],
  beden: ['#08b848', '#03401c', '#10a85c', '#48f088', '#d8ffe8', '#10c8a0', '#045a34'],
  insan: ['#f86c04', '#6a1c04', '#e85400', '#ff8a10', '#ffe0b0', '#ff6a00', '#8a2c04'],
  ev: ['#0c98d8', '#081650', '#0c68ff', '#20b0ff', '#c8f4ff', '#08c8c0', '#0a2a8c'],
  ogren: ['#9444e0', '#380c60', '#6a1cf4', '#a868ff', '#e4d0ff', '#8a3cf0', '#4a1090'],
  krom: ['#dfe4ee', '#c9d0de', '#f4f6fb', '#aeb6c8', '#ffffff', '#cfd6e4', '#eef1f7'],
  gece: ['#1a1d30', '#2a2f4e', '#454b74', '#14162a', '#5a5f8c', '#232743', '#8087b4'],
  gul: ['#ff1f8c', '#5a0850', '#dc1098', '#ff60c0', '#ffd8f0', '#ff3aa4', '#80147a'],
};
/** deeper paint for buttons: white words stay readable on it */
export const KOYU: Record<Renk, string[]> = {
  atolye: ['#2c5cf0', '#3a6cf6', '#3f7df2', '#6a58f0', '#5a4ee8', '#2f7fe8', '#3f66f4'],
  is: ['#e03a4a', '#ea4a42', '#e85a34', '#e6503c', '#e44446', '#dc3a52', '#ea5648'],
  beden: ['#0c8a5c', '#0f9464', '#149a68', '#3a9438', '#0f8f7c', '#0c8870', '#18986a'],
  insan: ['#d0620a', '#d86c0c', '#d0700e', '#dc6424', '#cc5c12', '#d8700e', '#d2680e'],
  ev: ['#0a86a0', '#0f90aa', '#1296ae', '#2f7ce0', '#0f8aa6', '#1498a0', '#0f86aa'],
  ogren: ['#7a3fe6', '#8648f0', '#9254f6', '#6e60f0', '#8244ea', '#9a50ec', '#7840e4'],
  krom: ['#8f97ab', '#a5adc0', '#c0c6d4', '#7f879c', '#d8dce6', '#99a1b4', '#b4bbcb'],
  gece: ['#14162a', '#1d2038', '#2a2e50', '#10121f', '#343962', '#191c33', '#23274a'],
  gul: ['#c8206a', '#d4307a', '#dc4488', '#b81f6e', '#c42a90', '#c0246a', '#e0508e'],
};
/** ink for coloured words on glass */
export const INKC: Record<Renk, string> = { atolye: '#1a3cbe', is: '#b02a10', beden: '#0a6a47', insan: '#8a2c04', ev: '#08657a', ogren: '#5f2bc0', krom: '#4d5468', gece: '#1a1d30', gul: '#a81458' };
/** accent of the page (buttons in CSS fallback, carets, focus rings) */
export const ANA: Record<Renk, string> = { atolye: '#2f62ff', is: '#ff4b38', beden: '#12a868', insan: '#ff951f', ev: '#14a9cc', ogren: '#8a4bff', krom: '#7d879d', gece: '#454b74', gul: '#ff2f86' };

/** ramp texture rows (see engine.ts): 0 rainbow, 1 soft rainbow, 2-3 pearl, 4… paints, 20… deep paints */
export const ROW: Record<Renk, number> = { atolye: 4, is: 5, beden: 6, insan: 7, ev: 8, ogren: 9, krom: 10, gece: 11, gul: 12 };
export const DEEP = 16;

type Bolum = { renk: Renk; isaret: string };
/** route → its colour and its painted sign */
const ROUTES: [RegExp, Renk, string][] = [
  [/^\/?$/, 'is', 'bugun'], [/^\/calendar/, 'atolye', 'takvim'], [/^\/day/, 'atolye', 'gun'], [/^\/tasks/, 'beden', 'isler'],
  [/^\/projects/, 'insan', 'projeler'], [/^\/journal/, 'ogren', 'gunluk'], [/^\/inbox/, 'is', 'yakala'], [/^\/pages/, 'ogren', 'sayfalar'],
  [/^\/ideas/, 'is', 'fikirler'], [/^\/tags/, 'ev', 'etiket'], [/^\/story|^\/summary/, 'ogren', 'hikaye'], [/^\/gallery/, 'ev', 'galerim'],
  [/^\/artworks/, 'is', 'eserler'], [/^\/collections/, 'ogren', 'koleksiyon'], [/^\/opportunities/, 'insan', 'firsat'], [/^\/kit/, 'atolye', 'dosya'],
  [/^\/social/, 'gul', 'sosyal'], [/^\/contacts/, 'insan', 'kisiler'], [/^\/files/, 'ev', 'dosya'], [/^\/templates/, 'beden', 'sablon'],
  [/^\/trash/, 'krom', 'cop'], [/^\/settings/, 'ev', 'ayarlar'], [/^\/habits/, 'beden', 'aliskanlik'], [/^\/focus/, 'insan', 'odak'], [/^\/evening/, 'ogren', 'aksam'], [/^\/memories/, 'gul', 'hikaye'],
];
export function bolumOf(path: string): Bolum { const r = ROUTES.find(([re]) => re.test(path)); return r ? { renk: r[1], isaret: r[2] } : { renk: 'is', isaret: 'bugun' }; }
/** a steady colour for any record (project, person, tag…) from its id, or the nearest paint to its own colour */
export function renkOf(id: string): Renk { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return RENKLER[h % 6]; }
export function nearRenk(hex: string | null | undefined): Renk {
  const m = /^#?([0-9a-f]{6})/i.exec(hex ?? ''); if (!m) return 'atolye';
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.08) return 'krom';
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  return h < 18 ? 'is' : h < 62 ? 'insan' : h < 160 ? 'beden' : h < 200 ? 'ev' : h < 245 ? 'atolye' : h < 300 ? 'ogren' : h < 345 ? 'gul' : 'is';
}
