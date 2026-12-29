// For trying things out in dev without writing anything into the owner's real journal: answers every write itself and
// keeps the changed page_blocks and pages in memory. In the page: await import('/tests/audit/yazmaz.js').then((m) => m.kur())
// It is gone after a reload; move between pages with m.git('/journal').
const satirlar = { page_blocks: new Map(), pages: new Map() }, silinen = new Set();
export const yazilan = [];
export function kur() {
  if (window.__yazmaz) return 'already on'; const asil = window.fetch.bind(window); window.__yazmaz = yazilan;
  const cevap = (v, bir) => new Response(JSON.stringify(bir ? (Array.isArray(v) ? v[0] ?? null : v) : v), { status: 200, headers: { 'content-type': 'application/json' } });
  window.fetch = async (girdi, ayar = {}) => {
    const istek = new Request(girdi, ayar), u = new URL(istek.url), m = istek.method.toUpperCase(); if (!u.hostname.endsWith('.supabase.co') || u.pathname.startsWith('/auth/')) return asil(girdi, ayar);
    const tablo = u.pathname.split('/rest/v1/')[1], bir = (istek.headers.get('accept') ?? '').includes('vnd.pgrst.object'), kat = satirlar[tablo], esit = (k) => { const v = u.searchParams.get(k); return v?.startsWith('eq.') ? [v.slice(3)] : v?.startsWith('in.(') ? v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')) : null; };
    if (m === 'GET' || m === 'HEAD') {
      const r = await asil(girdi, ayar); if (!kat || !(kat.size || silinen.size) || !r.ok || m === 'HEAD') return r; let v = await r.clone().json(); if (!Array.isArray(v)) return r;
      const say = [...u.searchParams].filter(([k, x]) => /^(eq|in)\./.test(x) && k !== 'select'), uyar = (s) => say.every(([k]) => esit(k).includes(String(s[k])));
      v = v.map((s) => kat.get(s.id) ?? s).filter((s) => !silinen.has(s.id)); kat.forEach((s) => { if (!v.some((x) => x.id === s.id) && uyar(s)) v.push(s); }); return cevap(v.sort((a, b) => (a.position ?? 0) - (b.position ?? 0)));
    }
    let g = null; try { g = await istek.clone().json(); } catch { /* no body */ } yazilan.push([m, u.pathname + u.search, g]);
    if (kat && m === 'POST') { const l = [].concat(g).map((s) => ({ id: crypto.randomUUID(), file_id: null, task_id: null, ref_page_id: null, ...(kat.get(s.id) ?? {}), ...s })); l.forEach((s) => { kat.set(s.id, s); silinen.delete(s.id); }); return cevap(l, bir); }
    if (kat && m === 'PATCH') { const l = (esit('id') ?? []).map((id) => { const s = { ...(kat.get(id) ?? { id }), ...g }; if (kat.has(id)) kat.set(id, s); return s; }); return cevap(l, bir); }
    if (kat && m === 'DELETE') { (esit('id') ?? []).forEach((id) => { kat.delete(id); silinen.add(id); }); return cevap([]); }
    return cevap([].concat(g ?? {}), bir);
  };
  return 'nothing is written from now on';
}
export const git = (yol) => { history.pushState({}, '', yol); dispatchEvent(new PopStateEvent('popstate')); };
/** fills an empty day with every kind of writing and drawing, then opens each mode and window of the paper: what the layout check should look at too */
export async function dene(gun = '2026-11-20') {
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), dug = (t, kok = document) => [...kok.querySelectorAll('button')].filter((b) => b.offsetWidth).find((b) => (b.getAttribute('aria-label') ?? b.textContent).trim() === t);
  const SIRA = Array.from({ length: 20 }, () => crypto.randomUUID()), page_id = crypto.randomUUID(), at = (k, x, y, w) => ({ at: { k, x, y, p: 620, s: SIRA[2], ...(w ? { w } : {}) } }), l = [
    ['h1', { text: 'A big title of the day' }], ['text', { text: 'A line with **bold** and a longer sentence, so that it runs into the next line of the paper' }], ['todo', { text: 'something to do' }], ['bullet', { text: 'one' }], ['numbered', { text: 'two' }], ['quote', { text: 'her words' }], ['callout', { text: 'a note that stands out', bg: '#fdf0c4' }], ['toggle', { text: 'folded' }],
    ['text', { text: 'free words', ...at('a', 560, 900) }], ['text', { text: 'a wider free text that has its own width', ...at('b', 80, 1150, 420) }], ['divider', {}], ['text', { text: '' }],
  ];
  satirlar.pages.clear(); satirlar.page_blocks.clear(); satirlar.pages.set(page_id, { id: page_id, project_id: null, parent_id: null, title: gun, icon: '📔', position: 0, updated_at: new Date().toISOString(), journal_day: gun, cover_file_id: null, deleted_at: null });
  l.forEach(([type, content], i) => { const id = SIRA[i]; satirlar.page_blocks.set(id, { id, page_id, type, content, file_id: null, task_id: null, ref_page_id: null, position: i + 1 }); });
  const id = crypto.randomUUID(); satirlar.page_blocks.set(id, { id, page_id, type: 'drawing', position: 0, file_id: null, task_id: null, ref_page_id: null, content: { ink: true, v: 2, w: 1000, h: 900, strokes: [{ c: '#2b62ff', r: 'atolye', s: 14, p: [[600, 700, .5], [700, 780, .6], [820, 700, .5]] }, { c: '#2b62ff', s: 10, z: 130, t: 'sticker', n: 'bugun', p: [[880, 520, .5]] }] } });
  git(`/journal/${gun}`); await bekle(3500); for (let i = 0; i < 20 && document.querySelectorAll('.masa').length > 1; i++) await bekle(300); /* the page that turns away is still there */ const mod = (t) => dug(t, document.querySelector('.alet')); return { bekle, dug, mod };
}
/** the paper in each mode and each window: buttons that touch, stick out of the window or have words that run out of them */
let gunNo = 0;
export async function kagitBak() {
  const { bekle, dug, mod } = await dene(`2026-11-${10 + (gunNo++ % 20)}`), out = [], ad = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 26);
  const masa = () => [...document.querySelectorAll('.masa')].filter((e) => !e.closest('.su-giden')).pop(), bak = (yer) => {
    const W = document.documentElement.clientWidth, H = innerHeight, kok = document.querySelector('.acilir') ?? masa(); if (!kok) { out.push(`${yer}: YOK`); return; }
    const l = [...kok.querySelectorAll('button, input, textarea, select, .bub, label')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.offsetWidth > 2).map((e) => [e, e.getBoundingClientRect()]);
    if (kok.matches('.acilir')) { const r = kok.getBoundingClientRect(); if (r.left < 0 || r.top < 0 || r.right > W + 1 || r.bottom > H + 1) out.push(`${yer}: PENCERE TAŞIYOR ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); if ([...kok.children].some((e) => !e.matches('.gl-wrap') && e.scrollWidth > e.clientWidth + 1)) out.push(`${yer}: YANA KAYIYOR`); }
    l.forEach(([e, a], i) => {
      if (a.right > W + 1 || a.left < 0) out.push(`${yer}: DIŞARIDA ${ad(e)} ${Math.round(a.left)}-${Math.round(a.right)}`);
      if (e.tagName === 'BUTTON' && !e.matches('.boy, .alet-r button') && e.scrollWidth > e.clientWidth + 2) out.push(`${yer}: YAZI TAŞIYOR ${ad(e)} ${e.scrollWidth}>${e.clientWidth}`);
      for (const [f, b] of l.slice(i + 1)) { if (e.contains(f) || f.contains(e) || !!e.closest('.alet') !== !!f.closest('.alet') || e.matches('.tut') && f.matches('.tut')) continue; const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > -1 && y > -1 && Math.max(x, y) > 1.5) out.push(`${yer}: DEĞİYOR ${ad(e)} ↔ ${ad(f)} ${Math.round(x)}x${Math.round(y)}`); }
    });
    const kag = [...masa().querySelectorAll('.kag > .block-row, .kag > .srb')].map((e) => [e, e.getBoundingClientRect()]); kag.forEach(([e, a], i) => { for (const [f, b] of kag.slice(i + 1)) if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`${yer}: YAZILAR ÜST ÜSTE ${ad(e)} ↔ ${ad(f)}`); });
  };
  const kapat = async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await bekle(350); };
  const ac = async (t) => { const b = dug(t); if (!b || b.disabled) { out.push(`${t}: düğme yok`); return; } b.click(); await bekle(500); bak(t); await kapat(); };
  bak('Write'); await ac('Stickers and photos'); await ac('More');
  const r = masa().querySelector('.kag .rich'), gir = () => { r.focus(); if (!document.hasFocus()) r.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }; gir(); const s = getSelection(); s.selectAllChildren(r); s.collapseToEnd(); await bekle(400); bak('Write, caret in');
  for (const b of [...document.querySelectorAll('.eb button')].filter((b) => b.offsetWidth && b.hasAttribute('aria-expanded')).map((b) => b.getAttribute('aria-label') || b.textContent)) { gir(); await bekle(250); await ac(b.trim()); }
  gir(); s.selectAllChildren(r); await bekle(700); bak('Write, chosen words'); s.removeAllRanges(); r.blur();
  mod('Draw')?.click(); await bekle(500); bak('Draw'); dug('Eraser')?.click(); await bekle(300); bak('Eraser'); dug('Pen')?.click();
  mod('Move')?.click(); await bekle(500); bak('Move'); mod('Write')?.click(); return { en: document.documentElement.clientWidth, out: [...new Set(out)].slice(0, 14) };
}
