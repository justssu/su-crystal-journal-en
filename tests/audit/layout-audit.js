// Walks through every page at the present window size and lists what overlaps, sticks out, is cut or is not round.
// Dev only: in the console of the signed-in journal: (await import('/tests/audit/layout-audit.js')).tara()
const YOL = ['/', '/calendar/year', '/calendar/month', '/calendar/week', '/calendar/agenda', '/day', '/tasks', '/tasks?view=all', '/projects', '/journal', '/inbox', '/pages', '/ideas', '/tags', '/gallery', '/artworks', '/opportunities', '/contacts', '/social', '/files', '/settings', '/templates', '/trash', '/habits', '/focus', '/evening', '/memories', '/kit', '/summary'];
const ARA = 3; // px: the owner's fixed rule, nothing may touch: anything nearer than this counts as touching
const ad = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).trim().replace(/\s+/g, '.').slice(0, 44)}“${(e.getAttribute('aria-label') || e.innerText || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 24)}”`;
const gor = (e) => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 && e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).opacity !== '0'; }; // a page that is still melting in counts as seen
/** the part of a box that its scrolling or cutting parents let through */
function kirpik(e) {
  const b = e.getBoundingClientRect(); let l = b.left, t = b.top, r = b.right, a = b.bottom;
  for (let p = e.parentElement; p && !p.matches('.cb-scroll, #root'); p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const c = p.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); a = Math.min(a, c.bottom); } }
  return { left: l, top: t, right: r, bottom: a, w: r - l, h: a - t };
}
function bak(kok) {
  const out = new Set(), say = (t) => out.add(t);
  const sc = kok.closest('.cb-scroll') ?? kok; if (sc.scrollWidth > sc.clientWidth + 2) { const z = sc.getBoundingClientRect(), kim = [...sc.querySelectorAll('*')].filter((e) => { if (e.matches('.turn-region') || e.closest('svg, canvas, .gl-wrap') || !gor(e)) return false; const k = kirpik(e); return k.w > 2 && k.right > z.right + 2; }).filter((e, _, l) => !l.some((f) => f !== e && e.contains(f))).slice(0, 3); if (kim.length) say(`SAYFA yana taşıyor ${sc.scrollWidth}>${sc.clientWidth}: ${kim.map(ad).join(' , ')}`); }
  const bt = [...new Set([...(kok.closest('.cb-right')?.querySelectorAll('.cb-top button') ?? []), ...kok.querySelectorAll('button, a.btn, .check, select, input:not([type=hidden]), .chip, .pill')])].filter(gor); // with the round buttons above the page
  for (const e of kok.querySelectorAll('input, select, textarea, button')) if (gor(e) && /inset|outset/.test(getComputedStyle(e).borderTopStyle)) say(`ÇIPLAK KUTU ${ad(e)}`); // the browser's own frame: no style of ours
  const kut = bt.map((e) => kirpik(e));
  for (let i = 0; i < bt.length; i++) {
    const e = bt[i], b = kut[i]; if (b.w < 2 || b.h < 2) continue;
    for (let j = i + 1; j < bt.length; j++) {
      const f = bt[j], c = kut[j]; if (c.w < 2 || c.h < 2 || e.contains(f) || f.contains(e)) continue;
      if (f.matches('.mik') && e.matches('input, textarea') || e.matches('.mik') && f.matches('input, textarea') || e.matches('.cb-corner') || f.matches('.cb-corner')) continue;
      const x = Math.min(b.right, c.right) - Math.max(b.left, c.left), y = Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top);
      if (x > 1.5 && y > 1.5) say(`ÇAKIŞMA ${Math.round(x)}x${Math.round(y)} ${ad(e)} ↔ ${ad(f)}`);
      else if (Math.min(x, y) > -ARA && Math.max(x, y) > 1.5) say(`DEĞİYOR ${(-Math.min(x, y)).toFixed(1)} px ${ad(e)} ↔ ${ad(f)}`);
    }
    const g = e.dataset.gl, w = e.offsetWidth, h = e.offsetHeight;
    if (e.matches('.icon-btn, .icon-only, .mik, .tr-del, .sub-btn') && Math.abs(w - h) > 1.5) say(`YUVARLAK DEĞİL ${w}x${h} ${ad(e)}`);
    if (e.tagName === 'BUTTON' && !e.matches('.mik, .alet-r button') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== 'ellipsis') say(`YAZI TAŞIYOR ${e.scrollWidth}>${e.clientWidth} ${ad(e)}`);
    if ((g === 'krom' || g === 'boya' || g === 'cam') && e.innerText?.trim()) { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), z = e.getBoundingClientRect(); if (q.width && (q.left < z.left + 2 || q.right > z.right - 2 || q.top < z.top - 1 || q.bottom > z.bottom + 1)) say(`YAZI HALKADA ${ad(e)}`); }
    const p = e.parentElement?.closest('[data-gl="panel"], [data-gl="row"], [data-gl="field"], [data-gl="pop"]');
    if (p) { const z = p.getBoundingClientRect(); if (b.left < z.left - 1 || b.right > z.right + 1 || b.bottom > z.bottom + 1 || b.top < z.top - 1) say(`KUTUDAN ÇIKIYOR ${ad(e)} ⊄ ${ad(p)}`); }
  }
  const pn = [...kok.querySelectorAll('[data-gl="panel"]:not(.tg-col), [data-gl="row"]')].filter(gor), pk = pn.map(kirpik);
  for (let i = 0; i < pn.length; i++) for (let j = i + 1; j < pn.length; j++) { if (pn[i].contains(pn[j]) || pn[j].contains(pn[i])) continue; const b = pk[i], c = pk[j], x = Math.min(b.right, c.right) - Math.max(b.left, c.left), y = Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top); if (x > 1.5 && y > 1.5) say(`KUTULAR ÇAKIŞIYOR ${Math.round(x)}x${Math.round(y)} ${ad(pn[i])} ↔ ${ad(pn[j])}`); else if (Math.min(x, y) > -ARA && Math.max(x, y) > 1.5) say(`KUTULAR DEĞİYOR ${(-Math.min(x, y)).toFixed(1)} px ${ad(pn[i])} ↔ ${ad(pn[j])}`); }
  // lists that end in the middle of a row (only where the box, not the page, is what cuts)
  for (const e of kok.querySelectorAll('.ev-k .scroll-y')) { if (!gor(e) || e.scrollTop > 2) continue; const z = e.getBoundingClientRect(); for (const c of (e.querySelector(':scope > .kay') ?? e).children) { if (c.matches('.gl-wrap, .tup')) continue; const b = c.getBoundingClientRect(); if (b.height && b.top < z.bottom - 2 && b.bottom > z.bottom + 1.5) say(`YARIM SATIR ${Math.round(z.bottom - b.top)}/${Math.round(b.height)} ${ad(c)}`); } }
  // a button that sticks out of its box, a heading under something else
  for (const e of kok.querySelectorAll('.panel :is(button, a.btn, input, h2, h3), .home-date :is(h1 a > span, p > span)')) { if (!gor(e) || e.closest('.scroll-x, .seg')) continue; const p = e.closest('.panel') ?? e.closest('.home-date'), b = e.getBoundingClientRect(), z = p.getBoundingClientRect(); if (b.width && (b.right > z.right + 1 || b.left < z.left - 1)) say(`TAŞIYOR ${Math.round(Math.max(b.right - z.right, z.left - b.left))} px ${ad(e)} ⊄ ${ad(p)}`); }
  // words of a Home box: clear of its rim, and no heading cut
  for (const p of kok.querySelectorAll('.ev-k > .panel')) { const z = p.getBoundingClientRect(), w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement; if (!n.data.trim() || !gor(e) || e.closest('.scroll-y, svg, option')) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width && b.bottom > z.bottom - 9) say(`YAZI KUTUNUN DİBİNDE ${Math.round(z.bottom - b.bottom)} px ${ad(e)}`); } }
  for (const h of kok.querySelectorAll('.panel-head :is(h2, h3)')) { const n = [...h.childNodes].find((x) => x.nodeType === 3 && x.data.trim()) ?? h.querySelector('span')?.firstChild; if (!gor(h) || n?.nodeType !== 3) continue; let at = 0; for (const s of n.data.split(/(\s+)/)) { const r = document.createRange(); r.setStart(n, at); at += s.length; r.setEnd(n, at); if (s.trim() && new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))).size > 1) say(`KELİME BÖLÜNÜYOR “${s}”`); } }
  for (const h of kok.querySelectorAll('.panel-head :is(h2, h3)')) if (gor(h) && h.scrollWidth > h.clientWidth + 1 && getComputedStyle(h).overflowX !== 'visible') say(`BAŞLIK KESİK ${ad(h)}`);
  // buttons cut by a box that does not scroll; words lying on the buttons above or under them
  for (const e of kok.querySelectorAll('button, a.btn')) { if (!gor(e)) continue; const b = e.getBoundingClientRect(); for (let p = e.parentElement; p && p !== kok; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY + s.overflowX)) break; if (s.overflowY !== 'hidden' && s.overflowY !== 'clip') continue; const z = p.getBoundingClientRect(); if (b.top < z.top - 2 || b.bottom > z.bottom + 2 || b.left < z.left - 2 || b.right > z.right + 2) { say(`DÜĞME KESİK ${ad(e)} ⊄ ${ad(p)}`); break; } } }
  for (const p of kok.querySelectorAll('p')) for (const [n, d] of [[p.nextElementSibling, 1], [p.previousElementSibling, -1]]) { if (!n || !gor(p) || !gor(n) || !p.innerText.trim() || !(n.matches('button, .btn') || n.querySelector(':scope > button, :scope > .btn'))) continue; const b = p.getBoundingClientRect(), z = n.getBoundingClientRect(); if (Math.min(b.right, z.right) - Math.max(b.left, z.left) < 2) continue; const a = d > 0 ? z.top - b.bottom : b.top - z.bottom; if (a < 3 && a > -12) say(`YAZI DÜĞMEYE YAPIŞIK ${a.toFixed(0)} px ${ad(p)} ↔ ${ad(n)}`); }
  // small words side by side (weekdays, the bar at the bottom): never touching, never cut
  const yan = (l) => { const k = l.filter(gor).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return [e, r.getBoundingClientRect()]; }); for (let i = 1; i < k.length; i++) { const [e, b] = k[i], [f, c] = k[i - 1]; if (Math.abs(b.top - c.top) < 6 && b.left - c.right < 1.5) say(`YAN YANA DEĞİYOR ${(b.left - c.right).toFixed(1)} ${ad(f)} ↔ ${ad(e)}`); } };
  yan([...kok.querySelectorAll('.hafta .hf small')]); yan([...kok.querySelectorAll('.hafta .hf b')]);
  const dk = [...document.querySelectorAll('.cr-dock :is(a, button) :is(span, small):not(.sign)')].filter((e) => !e.children.length && e.textContent.trim()); yan(dk); for (const e of dk) { const r = document.createRange(); r.selectNodeContents(e); if (gor(e) && Math.max(e.scrollWidth, r.getBoundingClientRect().width) > e.getBoundingClientRect().width + .6) say(`ALT ÇUBUKTA KESİK ${ad(e)}`); }
  // inside a button: its sign and its words apart, and both clear of the rim of a round one
  for (const e of [...kok.querySelectorAll('button, a.btn'), ...document.querySelectorAll('.cb-top button, .cr-dock :is(a, button)')]) { const s = e.querySelector(':scope > svg'); if (!s || !gor(e)) continue; const b = s.getBoundingClientRect(), z = e.getBoundingClientRect(); if (!b.width) continue;
    for (const n of e.childNodes) { if (n === s || !n.textContent.trim() || (n.nodeType === 1 && !gor(n))) continue; const r = document.createRange(); r.selectNodeContents(n); const c = r.getBoundingClientRect(); if (!c.width) continue; const x = Math.min(b.right, c.right) - Math.max(b.left, c.left), y = Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top);
      if (Math.min(x, y) > -1.5 && Math.max(x, y) > 1) say(`DÜĞME İÇİ DEĞİYOR ${(-Math.min(x, y)).toFixed(1)} px ${ad(e)}`); if (Math.abs(z.width - z.height) < 2 && (c.bottom > z.bottom - 5 || c.right > z.right - 5 || c.left < z.left + 5 || c.top < z.top + 5)) say(`YUVARLAĞIN KENARINDA ${ad(e)}`); } }
  // a field made of a box with a sign, a writing line and a microphone: all of them inside its rim, the sign near its words, one frame only
  for (const k of kok.querySelectorAll('label:has(> svg + input), [data-gl="field"]')) { const e = k.querySelector('input:not([type=checkbox], [type=radio])'); if (!e || !gor(k) || !gor(e)) continue; const z = k.getBoundingClientRect(), b = e.getBoundingClientRect(), s = k.querySelector(':scope > svg'), m = k.querySelector('.mik:not([hidden])');
    if (parseFloat(getComputedStyle(k).borderTopLeftRadius) < 6) say(`ALAN KÖŞELİ ${ad(e)}`); if (e.dataset.gl) say(`ALAN İÇİNDE ALAN ${ad(e)}`);
    if (s && gor(s)) { const c = s.getBoundingClientRect(), ara = b.left + parseFloat(getComputedStyle(e).paddingLeft) - c.right; if (c.left < z.left + 9 || c.top < z.top + 6 || c.bottom > z.bottom - 6) say(`İŞARET ALANIN KENARINDA ${Math.round(c.left - z.left)} px ${ad(e)}`); if (b.top < c.bottom && b.bottom > c.top && (ara < 4 || ara > 16)) say(`İŞARET İLE YAZI ARASI ${Math.round(ara)} px ${ad(e)}`); }
    if (m && gor(m)) { const c = m.getBoundingClientRect(); if (c.right > z.right - 6 || c.top < z.top + ARA - .5 || c.bottom > z.bottom - ARA + .5) say(`MİKROFON ALANIN KENARINDA ${ad(e)}`); } }
  // the menu on the left: words clear of the glass rim
  for (const e of document.querySelectorAll('.cr-nav a .lbl')) { if (!gor(e)) continue; const b = e.getBoundingClientRect(), z = e.closest('a').getBoundingClientRect(); if (b.right > z.right - 12 || b.top < z.top + 4 || b.bottom > z.bottom - 4) say(`MENÜ YAZISI KENARDA ${ad(e)}`); }
  // hints inside writing fields that are cut
  const cx = document.createElement('canvas').getContext('2d');
  for (const e of kok.querySelectorAll('input[placeholder], textarea[placeholder]')) { if (e.value || !gor(e)) continue; const s = getComputedStyle(e), en = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); cx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const g = e.tagName === 'INPUT' ? cx.measureText(e.placeholder).width : Math.max(...e.placeholder.split(/\s+/).map((k) => cx.measureText(k).width)); if (g > en + 1) say(`İPUCU KESİK ${Math.round(g)}>${Math.round(en)} ${ad(e)}`); }
  // words over words
  const yz = []; const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n && yz.length < 700; n = w.nextNode()) { const e = n.parentElement; if (!n.data.trim() || !gor(e) || e.closest('svg, option')) continue; const r = document.createRange(); r.selectNodeContents(n); const k = kirpik(e); for (const q of r.getClientRects()) { const l = Math.max(q.left, k.left), t = Math.max(q.top, k.top), R = Math.min(q.right, Math.max(k.right, q.left)), a = Math.min(q.bottom, k.bottom); if (R - l > 2 && a - t > 4) yz.push([e, l, t, R, a, n.data.trim().slice(0, 20)]); } }
  for (let i = 0; i < yz.length; i++) for (let j = i + 1; j < yz.length; j++) { const p = yz[i], q = yz[j]; if (p[0].contains(q[0]) || q[0].contains(p[0])) continue; const x = Math.min(p[3], q[3]) - Math.max(p[1], q[1]), y = Math.min(p[4], q[4]) - Math.max(p[2], q[2]); if (x > 3 && y > 5) say(`YAZI ÜSTÜNE YAZI “${p[5]}” ↔ “${q[5]}”`); }
  const l = [...out]; l.sayi = [bt.length, pn.length, yz.length]; return l;
}
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
export async function tara(yollar = YOL, ms = 900) {
  const son = {}, sayi = {}, ilk = location.pathname + location.search;
  await bekle(2500); // after a change of window size the first page still has its old widths
  const liste = [...yollar], bulundu = new Set(); // one page of every kind of record is looked at too, found through the links
  for (const y of liste) {
    history.pushState({}, '', y); dispatchEvent(new PopStateEvent('popstate', { state: {} })); await bekle(ms);
    const kok = document.querySelector('.main'); if (!kok) { son[y] = ['sayfa yok']; continue; }
    if (yollar === YOL) for (const k of document.querySelectorAll('a[href]')) { const m = /^\/(projects|pages|opportunities|artworks|tags|collections)\/[^/?]+/.exec(k.getAttribute('href')); if (m && !bulundu.has(m[1])) { bulundu.add(m[1]); liste.push(m[0]); } }
    const l = bak(kok); sayi[y] = `${kok.querySelector('h1')?.innerText?.slice(0, 14) ?? '-'} ${l.sayi.join('/')}`; if (l.length) son[y] = l.length > 9 ? [...l.slice(0, 9), `… +${l.length - 9}`] : l;
  }
  history.pushState({}, '', ilk); dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  return { en: `${document.documentElement.clientWidth}x${document.documentElement.clientHeight}`, kok: document.documentElement.className, son, sayi };
}
