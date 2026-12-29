// The 18 colour worlds of her own Prizma 5 app (~/Desktop/Prizma-5, src/app.js: NEO). ONE of them at a time wears the whole app (palet.ts), in this order.
// [name, the picture's colours, the ground's colours]
export const PRIZMA: [string, string, string][] = [
  ['Buzul orkide', '05060f 141a66 3354e6 7aa8ff e6ecff ff6a58 d8102c 3a0a3c 2a48d8 a0c4ff', '04050d 080c26 1a2a94 4a74f0 8a94ff c4b4ff'],
  ['Krom örümcek', '040305 3c0810 d81c18 ff6a3c ffd4d8 e070b0 5a1c70 0c0610 f03020 ffe6ea', '030204 080306 300814 b81820 ff5a48 e878b0 7a4cc0'],
  ['Alev krizantem', '1c0408 b01014 ff3c10 ff9a18 ffe8a8 ffa8e0 a860ff 3a2cc0 ff5a20 fff0d0', '010603 02081a 0a1650 2c3cc0 7a58e8 e85cc0 ff6a38'],
  ['Şeker kalp', '1c0632 80147a ff1f8c ff6a4c ffc83c a8ea50 ff70c0 c078ff 6a9cff ffd8f0', '0a0318 2a0850 9a1488 ff3aa4 ff8cd0 c88cff 78a8ff'],
  ['Kabuk', '050403 4a1604 e85400 ff8a10 ffc860 e4ded0 5c2c88 140818 ff6a00 fff0dc', '040404 0a0908 241c18 5a2a80 e85a08 ffa028 e8e0d0'],
  ['Gece balesi', '03050c 0a1e9c 0c68ff 08c8b0 28e048 c8f020 ffb010 ff1c94 5a10a0 1890ff', '030306 04060c 081650 1450e0 20b0ff 90f0d0'],
  ['Neon damla', '050208 5a0850 ff0cb8 ffb8ee 18e0b8 0c60e0 0a1040 a0f020 ff9a10 ff30a0', '040206 08030c 3a0640 d00c98 ff60d0 20c8c8 1868e8'],
  ['Menekşe', '07030c 28087a 6a1cf4 e02c60 ff6a10 ffc410 a0f030 28d8c0 7a3cff e0c8ff', '040307 07040f 200a58 5a1ce0 ff5a20 ffb818 b0f040'],
  ['Kiraz', '080204 580614 dc1410 ff5a0c ffb018 f8f040 e8207c 48085c ff3c14 ffe470', '050206 0a040c 38084c b01888 f04050 f0c820 d8f028'],
  ['Kaplan', '030608 0c2428 7a2404 f86c04 ffb838 f4f4f0 8c84ff 3018b8 0a0820 ff8a10', '030408 080818 20127c 5a44f0 a8a4ff f0f0ff'],
  ['Mor kalp', '07030b 380c60 9444e0 d4b8ff ff1488 ff7010 f4e418 e01090 3c0a70 c898ff', '040306 0a0410 48063a f00c88 ff5a28 f8c018 e8f038'],
  ['Zümrüt nilüfer', '020503 03401c 08b848 48f088 0a78e8 0a1c70 ffa808 ffe890 10c858 0848c0', '020403 030a08 043c20 08a848 10c8a0 1c60e0 ffc030'],
  ['Gökkuşağı gelincik', '03030c 181c98 3c58ff 1cc8f8 30f070 f0f020 ff7a10 e8103c 501080 5070ff', '030306 05071a 141c7c 3c54f4 50a8ff 60e8d8'],
  ['Lav mozaik', '060406 681024 f8281c ff7c1c f4e448 38d0d8 2c5cf0 40107c ff3468 ff9a30', '040306 0a0508 3c0c1c c42030 ff6a28 e8d048 3098e0'],
  ['Orkide bahçesi', '030603 0a4a10 30c820 e8f010 ff8c10 e838c8 a868ff f0e4ff 1ca038 1878f0', '030503 050c08 0c3c18 28a828 b0e020 f07820 d83cc8'],
  ['Limon alev', '07030a 4c0c78 dc1098 ff5010 ffa810 f4f020 94d418 681090 ff20a0 ffd020', '050307 0a0510 34085c a01490 f04840 f8b818 e0f028'],
  ['Tüy', '040508 8c0c14 ff2414 ff8a24 ffe060 2cc83c 0c44e0 0a1048 ff3820 6890ff', '030408 060a14 0c2478 1c58e8 28b868 f05028 ff9030'],
  ['Opal hücre', '080608 401c2c e85c28 ffa458 ff68ac a868e8 5cb4e8 1c1830 ff7a38 ffd0a8', '060506 0c0a0c 302028 a04858 f08858 e078b0 7098d8'],
];
type C = number[];
export const rgb = (h: string): C => [0, 2, 4].map((k) => parseInt(h.replace('#', '').slice(k, k + 2), 16));
export const hexOf = (c: C) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const lum = (c: C) => { const f = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
const hue = ([r, g, b]: C) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b) || 1; return ((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360; };
const top = (c: C) => Math.max(...c), sat = (c: C) => (top(c) - Math.min(...c)) / Math.max(top(c), 1), kat = (c: C, k: number) => c.map((v) => v * k);
/** deep enough for white words, or as ink on glass */
export const koyu = (c: C, l: number) => { let d = c; while (lum(d) > l) d = kat(d, 0.96); return d; };
export const acik = (c: C, l: number) => { let d = c; while (lum(d) < l) d = d.map((v) => v + (255 - v) * 0.06); return d; };
const SAY = 36;
/** Every picture has seven colours (the 2nd to the 8th of its row) and each has its part to play, as in Su's own palette (Su'yun paleti) (owner, 24 Dec: not one
 *  colour everywhere, not all of them everywhere: three on a box, all seven on the screen). The digits say who plays, in this order:
 *  lead, companion, shadow, light, first spark, second spark, third spark. */
const ROL = [
  '1203456', // Buzul orkide: cobalt with ice blue, night blue under it, frost on top; coral and crimson are the sparks
  '1203456', // Krom örümcek: red with ember orange, dried blood, pale chrome rose; pink, violet
  '1263540', // Alev krizantem: flame with amber over deep indigo, cream light; violet, rose
  '1503426', // Şeker kalp: sugar pink with candy pink, plum, honey light; lime, coral
  '1264530', // Kabuk: burnt orange with tangerine over black, bone light; plum, straw
  '1304652', // Gece balesi: electric blue with stage green, midnight, lime light; hot pink, gold
  '1302564', // Neon damla: neon pink with mint, dark plum, blush light; acid green, orange
  '1304526', // Menekşe: violet with orange, deep violet, gold light; lime, raspberry
  '1204536', // Kiraz: cherry with vermilion, dark wine, lemon light; magenta, amber
  '2304561', // Kaplan: tiger orange with amber over forest black, white fur; periwinkle, indigo
  '3102546', // Mor kalp: hot pink with violet, aubergine, lilac light; yellow, orange
  '1342560', // Zümrüt nilüfer: emerald with river blue, navy, fresh green light; gold, cream
  '1502643', // Gökkuşağı gelincik: blue petals with an orange heart, ink blue, sky light; poppy red, yellow
  '1263450', // Lav mozaik: lava red with orange over violet black, yellow light; turquoise, blue
  '1406523', // Orkide bahçesi: leaf green with orchid pink, moss, white light; lilac, yellow
  '1403526', // Limon alev: magenta with lemon, dark violet, amber light; lime, orange
  '1563420', // Tüy: scarlet with royal blue, navy, pale gold light; green, orange
  '2403516', // Opal hücre: apricot with lilac, dark cocoa, rose light; sky blue, terracotta
];
/** how much of the canvas each part takes */
const PAY = [4, 3, 2, 2, 2, 1, 1];
export type Palet = { ad: string; /** the palette in one round: deep, leaders, light, leaders, one accent */ tam: C[]; /** eight voices: a leading colour and its two neighbours (also in SuWidget.swift: `paletler`) */ ses: C[][]; canli: C[]; /** 36 rows of light for edges */ isik: C[][]; /** 36 rows of deep paint for buttons */ boya: C[][]; /** 10 rows of liquid paint, with its darkness */ dunya: C[][]; ink: C[]; /** deep tones under white words, for the phone widgets */ derin: C[] };
export const PALETLER: Palet[] = PRIZMA.map(([ad, on, zemin], no) => {
  const yedi = on.split(' ').slice(1, 8).map(rgb), z = zemin.split(' ').map(rgb), f = on.split(' ').map(rgb);
  // the darkest keep their depth, only never plain black on an edge
  const edge = yedi.map((c) => (top(c) < 84 ? kat(c, 84 / top(c)) : c)), rol = [...ROL[no]].map(Number), [A, E, G, L, S1, S2] = rol.map((i) => edge[i]);
  // the whole picture as one long band, in the picture's own order: for the cover, the window and the phone widgets
  const tam = edge.flatMap((c, i) => Array.from({ length: PAY[rol.indexOf(i)] }, () => c));
  // eight voices, each led by another colour of the picture, with the two colours that lie beside it there: a third of the picture on every box, the whole
  // picture on the screen. They are handed out in turn (engine.ts), so boxes near each other never wear the same one. Four rows a voice; then the light for the rings, then the whole band
  const ses = [0, 4, 1, 3, 0, 5, 1, 6].map((p, k) => { const i = rol[p], y = k > 3 ? -1 : 1, yan = (d: number) => edge[(i + d + 7) % 7]; return [edge[i], yan(y), k > 3 && p < 2 ? edge[rol[4 + p]] : yan(-y)]; });
  const isik = Array.from({ length: SAY }, (_, k) => {
    if (k === 35) return tam;
    if (k > 31) return [L, L, L, A, L, E];
    const [m, x, y] = ses[k >> 2]; return [[m, m, m, x, x, m, y, m], [m, m, x, m, m, m, y, y], [m, m, y, m, x, x, m], [m, m, m, m, y, x, x]][k & 3];
  });
  // yellow has no dark: on buttons its neighbours speak
  const canli = [A, E, S1, L, S2, A], derinOlur = (c: C, y = 21) => { const h = hue(c); return sat(c) > 0.5 && top(c) > 90 && (h < y || h > 98); };
  const D1 = [A, E, S1, S2, G].filter((c) => derinOlur(c)), D = D1.length > 1 ? D1 : [A, E, S1, S2, G].filter((c) => derinOlur(c, 34));
  const boya = Array.from({ length: SAY }, (_, k) => { const m = k < 32 ? ses[k >> 2][0] : A, i = D.indexOf(m), j = i < 0 ? k >> 2 : i, p = D[j % D.length], q = D[(j + 1) % D.length]; return [koyu(p, 0.165), koyu(p, 0.15), koyu(q, 0.15), koyu(p, 0.165), koyu(p, 0.06)]; });
  const dunya = Array.from({ length: 10 }, (_, k) => (k % 3 === 2 ? [...z, ...z.slice(2, -1).reverse()] : f.map((_c, i) => f[(i + k) % f.length])));
  const g = D, ink = [koyu(kat(g[0], 0.9), 0.024), koyu(g[0], 0.052), koyu(g[1] ?? g[0], 0.056), koyu(g[2] ?? g[0], 0.05), koyu(kat(g[0], 0.9), 0.026)];
  const derin = [koyu(g[0], 0.03), koyu(g[0], 0.075), koyu(g[1] ?? g[0], 0.075), koyu(g[2] ?? g[0], 0.075), koyu(g[1] ?? g[0], 0.04)];
  return { derin, ses, ad, tam, canli, isik, boya, dunya, ink };
});
