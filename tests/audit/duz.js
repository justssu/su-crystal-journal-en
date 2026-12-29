// Finds every box with a flat ground (owner, 29 Dec 2026: no black and no flat ground anywhere, all is glass, chrome and running colours).
// In dev, signed in: await import('/tests/audit/duz.js').then((m) => m.tara())   or, for what is open now: m.bak()
const ad = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).trim().replace(/\s+/g, '.').slice(0, 60)}`;
export function bak(kok = document.body) {
  const out = new Map();
  for (const e of kok.querySelectorAll('*')) {
    if (e.closest('svg, canvas, #perde, .gl-wrap') || /^(IMG|VIDEO|CANVAS)$/.test(e.tagName)) continue; const b = e.getBoundingClientRect(); if (b.width < 40 || b.height < 22 || !e.checkVisibility({ visibilityProperty: true })) continue;
    const s = getComputedStyle(e), c = s.backgroundColor; if (s.backgroundImage !== 'none') continue;
    const n = c.match(/[\d.]+(e-\d+)?/g)?.map(Number) ?? [], srgb = c.startsWith('color('), [r, g, m] = srgb ? n.slice(0, 3).map((x) => x * 255) : n, a = n.length > 3 ? n[3] : 1; if (a < 0.5) continue;
    out.set(ad(e), `${Math.round(r)},${Math.round(g)},${Math.round(m)},${a} ${Math.round(b.width)}x${Math.round(b.height)}`);
  }
  return Object.fromEntries(out);
}
export async function tara(yollar = ['/', '/calendar/year', '/calendar/month', '/calendar/week', '/calendar/agenda', '/day', '/tasks', '/tasks?view=all', '/projects', '/journal', '/inbox', '/pages', '/ideas', '/tags', '/gallery', '/artworks', '/opportunities', '/contacts', '/social', '/files', '/settings', '/templates', '/trash', '/habits', '/focus', '/evening', '/memories', '/kit', '/summary']) {
  const hep = {}; for (const y of yollar) { history.pushState({}, '', y); dispatchEvent(new PopStateEvent('popstate')); await new Promise((r) => setTimeout(r, 1100)); for (const [k, v] of Object.entries(bak())) (hep[k] ??= [v, y]); } return hep;
}
