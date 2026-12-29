// Copies the palettes of src/su19/prizma.ts into the phone widgets (`paletler` in SuWidget.swift). Run after every change: node scripts/widget_palet.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/su19/prizma.ts'], bundle: true, write: false, format: 'esm' });
const { PALETLER, hexOf } = await import('data:text/javascript,' + encodeURIComponent(r.outputFiles[0].text));
const f = 'ios/App/Widget/SuWidget.swift', s = readFileSync(f, 'utf8'), q = (l) => `[${l.map((c) => `"${hexOf(c)}"`).join(', ')}]`;
const a = s.indexOf('let paletler:'), b = s.indexOf('\n]\n', a) + 3;
writeFileSync(f, s.slice(0, a) + `let paletler: [(ses: [[String]], derin: [String])] = [\n${PALETLER.map((p) => `    ([${p.ses.map(q).join(', ')}], ${q(p.derin)}), // ${p.ad}`).join('\n')}\n]\n` + s.slice(b));
