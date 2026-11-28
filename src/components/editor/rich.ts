// Canlı biçimli metin (contenteditable) ↔ saklanan metin biçimi (inline.tsx ile aynı söz dizimi; Türkçe uygulama da aynı satırları okur).
// Saklama: **kalın** *italik* ***ikisi*** __altı çizili__ ~~üstü çizili~~ ==vurgu== `kod` {c:renk|..} {h:renk|..} {d:tarih|etiket} [etiket](url) [[page:id|Başlık]]

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Ayrıştırıcı: iç içe biçimler (kalın içinde italik, renk içinde vurgu, bağlantı etiketinde kalın…) desteklenir. */
const PART = [
  String.raw`\{[cd]:[^|}\n]{1,40}\|(?:\{h:[^|}\n]{1,40}\|[^}\n]+\}|[^}\n])+\}`,
  String.raw`\{h:[^|}\n]{1,40}\|[^}\n]+\}`,
  String.raw`\[\[page:[0-9a-f-]{36}\|[^\]]*\]\]`,
  String.raw`\[(?:[^\]\n])+\]\((?:https?:\/\/|\/)[^)\s]+\)`,
  String.raw`\*\*\*(?:(?!\*\*\*)[^\n])+\*\*\*`,
  String.raw`\*\*(?:(?!\*\*)[^\n])+\*\*`,
  String.raw`(?<![*\w])\*(?!\*|\s)(?:[^*\n])+?\*(?![*\w])`,
  String.raw`__(?:(?!__)[^\n])+__`,
  String.raw`~~(?:(?!~~)[^\n])+~~`,
  String.raw`==(?:(?!==)[^\n])+==`,
  String.raw`\x60[^\x60\n]+\x60`,
];
export const RICH_RE = new RegExp(PART.join('|'), 'g');
const URL_RE = /https?:\/\/[^\s<>()]+/g;

export type Node2 = string | { t: 'b' | 'i' | 'bi' | 'u' | 's' | 'm' | 'code'; c: Node2[] } | { t: 'c' | 'h'; v: string; c: Node2[] }
  | { t: 'd'; v: string; label: string } | { t: 'page'; id: string; title: string } | { t: 'a'; href: string; c: Node2[] };

export function parse(text: string): Node2[] {
  const out: Node2[] = [];
  let last = 0;
  for (const m of text.matchAll(RICH_RE)) {
    const s = m[0], i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    last = i + s.length;
    let r: RegExpExecArray | null;
    if ((r = /^\{([cdh]):([^|}]+)\|([\s\S]+)\}$/.exec(s))) {
      if (r[1] === 'd') out.push({ t: 'd', v: r[2], label: r[3] });
      else out.push({ t: r[1] as 'c' | 'h', v: r[2], c: parse(r[3]) });
    } else if ((r = /^\[\[page:([0-9a-f-]{36})\|([^\]]*)\]\]$/.exec(s))) out.push({ t: 'page', id: r[1], title: r[2] });
    else if ((r = /^\[([\s\S]+)\]\(([^)]+)\)$/.exec(s))) out.push({ t: 'a', href: r[2], c: parse(r[1]) });
    else if (s.startsWith('***')) out.push({ t: 'bi', c: parse(s.slice(3, -3)) });
    else if (s.startsWith('**')) out.push({ t: 'b', c: parse(s.slice(2, -2)) });
    else if (s.startsWith('__')) out.push({ t: 'u', c: parse(s.slice(2, -2)) });
    else if (s.startsWith('~~')) out.push({ t: 's', c: parse(s.slice(2, -2)) });
    else if (s.startsWith('==')) out.push({ t: 'm', c: parse(s.slice(2, -2)) });
    else if (s.startsWith('`')) out.push({ t: 'code', c: [s.slice(1, -1)] });
    else out.push({ t: 'i', c: parse(s.slice(1, -1)) });
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Düzenlenebilir alan için HTML (çıplak URL'ler düz metin kalır ki yazarken bağlantıya hapsolmasın). */
export function toHtml(text: string, titleOf?: (id: string) => string | undefined): string {
  const h = (ns: Node2[]): string => ns.map((n) => {
    if (typeof n === 'string') return esc(n).replace(URL_RE, (u) => `<span class="bare-url">${u}</span>`);
    switch (n.t) {
      case 'b': return `<strong>${h(n.c)}</strong>`;
      case 'i': return `<em>${h(n.c)}</em>`;
      case 'bi': return `<strong><em>${h(n.c)}</em></strong>`;
      case 'u': return `<u>${h(n.c)}</u>`;
      case 's': return `<s>${h(n.c)}</s>`;
      case 'm': return `<mark>${h(n.c)}</mark>`;
      case 'code': return `<code>${h(n.c)}</code>`;
      case 'c': return `<span style="color:${esc(n.v)}">${h(n.c)}</span>`;
      case 'h': return `<mark style="background:${esc(n.v)}">${h(n.c)}</mark>`;
      case 'd': return `<span class="date-chip" contenteditable="false" data-d="${esc(n.v)}" data-l="${esc(n.label)}">📅 ${esc(n.label)}</span>`;
      case 'page': return `<span class="pg-mention" contenteditable="false" data-page="${n.id}" data-t="${esc(n.title)}">${esc(titleOf?.(n.id) ?? (n.title || 'Page'))}</span>`;
      case 'a': return `<a href="${esc(n.href)}" title="⌘/Ctrl + click to open">${h(n.c)}</a>`;
    }
    return '';
  }).join('');
  return h(parse(text));
}

// ── DOM → saklanan metin ──────────────────────────────
interface Sty { b?: boolean; i?: boolean; u?: boolean; s?: boolean; m?: boolean; code?: boolean; c?: string; h?: string; a?: string }
interface Run { text: string; st: Sty; raw?: boolean }
const RESET_C = '#010203'; // "varsayılan renk" işareti
export const COLOR_RESET = RESET_C;
const toHex = (v: string): string | undefined => {
  const s = v.trim().toLowerCase();
  if (!s || s === 'inherit' || s === 'initial' || s === 'transparent' || s === 'currentcolor') return undefined;
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(s);
  if (m) { if (m[4] !== undefined && Number(m[4]) === 0) return undefined; return '#' + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  if (/^#[0-9a-f]{3,8}$/.test(s)) return s.toUpperCase();
  return s.length <= 40 && !/[|}]/.test(s) ? s : undefined;
};

function runs(root: Node): Run[] {
  const out: Run[] = [];
  const walk = (n: Node, st: Sty, first: boolean) => {
    if (n.nodeType === 3) { const t = (n.nodeValue ?? '').replace(/​/g, '').replace(/ /g, ' '); if (t) out.push({ text: t, st }); return; }
    if (n.nodeType !== 1 && n.nodeType !== 11) return;
    const el = n as HTMLElement;
    if (n.nodeType === 1) {
      if (el.dataset.page) { out.push({ text: `[[page:${el.dataset.page}|${(el.dataset.t ?? el.textContent ?? '').replace(/[\]|]/g, '')}]]`, st: {}, raw: true }); return; }
      if (el.dataset.d) { out.push({ text: `{d:${el.dataset.d}|${el.dataset.l ?? ''}}`, st: {}, raw: true }); return; }
      const tag = el.tagName;
      if (tag === 'BR') { out.push({ text: '\n', st }); return; }
      if ((tag === 'DIV' || tag === 'P') && !first) out.push({ text: '\n', st });
      const s2: Sty = { ...st };
      if (tag === 'B' || tag === 'STRONG') s2.b = true;
      if (tag === 'I' || tag === 'EM') s2.i = true;
      if (tag === 'U') s2.u = true;
      if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') s2.s = true;
      if (tag === 'CODE') s2.code = true;
      if (tag === 'A' && el.getAttribute('href')) s2.a = el.getAttribute('href')!;
      if (tag === 'FONT' && el.getAttribute('color')) s2.c = toHex(el.getAttribute('color')!);
      const css = el.style;
      if (css) {
        if (css.fontWeight === 'bold' || Number(css.fontWeight) >= 600) s2.b = true;
        if (css.fontWeight === 'normal' || css.fontWeight === '400') s2.b = false;
        if (css.fontStyle === 'italic') s2.i = true;
        const dec = `${css.textDecoration} ${css.textDecorationLine}`;
        if (dec.includes('underline')) s2.u = true;
        if (dec.includes('line-through')) s2.s = true;
        if (css.color) s2.c = toHex(css.color);
        const bg = css.backgroundColor || (tag === 'MARK' ? css.background : '');
        if (bg) { const hx = toHex(bg); s2.h = hx; if (!hx) s2.m = false; }
      }
      if (tag === 'MARK' && !css?.backgroundColor && !css?.background) s2.m = true;
      if (s2.c === RESET_C) s2.c = undefined;
      el.childNodes.forEach((c, k) => walk(c, s2, first && k === 0));
      return;
    }
    n.childNodes.forEach((c, k) => walk(c, st, first && k === 0));
  };
  walk(root, {}, true);
  return out;
}
const same = (a: Sty, b: Sty) => !!a.b === !!b.b && !!a.i === !!b.i && !!a.u === !!b.u && !!a.s === !!b.s && !!a.m === !!b.m && !!a.code === !!b.code && a.c === b.c && a.h === b.h && a.a === b.a;
function emit(text: string, st: Sty): string {
  if (!text) return '';
  // Biçim işaretleri satır sonunu kapsayamaz: satırlara böl
  if (text.includes('\n') && (st.b || st.i || st.u || st.s || st.m || st.code || st.c || st.h || st.a)) return text.split('\n').map((x) => emit(x, st)).join('\n');
  // Baştaki/sondaki boşluklar işaretin dışında kalır (**a ** geçersiz olurdu)
  const lead = /^\s*/.exec(text)![0], trail = /\s*$/.exec(text.slice(lead.length))![0];
  let x = text.slice(lead.length, text.length - trail.length);
  if (!x) return text;
  if (st.code) x = '`' + x.replace(/`/g, "'") + '`';
  else {
    if (st.b && st.i) x = `***${x}***`; else if (st.b) x = `**${x}**`; else if (st.i) x = `*${x}*`;
    if (st.s) x = `~~${x}~~`;
    if (st.u) x = `__${x}__`;
    if (st.m && !st.h) x = `==${x}==`;
  }
  if (st.a && st.a !== text.trim()) x = `[${x}](${st.a})`;
  if (st.h) x = `{h:${st.h}|${x.replace(/[{}]/g, '')}}`;
  if (st.c) x = `{c:${st.c}|${x.replace(/\}/g, '')}}`;
  return lead + x + trail;
}
export function serialize(root: Node): string {
  const rs = runs(root);
  // Sondaki tek <br> (tarayıcı yer tutucusu) metin değildir
  while (rs.length && rs[rs.length - 1].text === '\n' && !rs[rs.length - 1].raw) rs.pop();
  const merged: Run[] = [];
  for (const r of rs) { const l = merged[merged.length - 1]; if (l && !l.raw && !r.raw && same(l.st, r.st)) l.text += r.text; else merged.push({ ...r }); }
  return merged.map((r) => (r.raw ? r.text : emit(r.text, r.st))).join('');
}

// ── İmleç (düz metin konumu; biçimden bağımsız) ───────
const isAtom = (n: Node) => n.nodeType === 1 && (n as HTMLElement).getAttribute('contenteditable') === 'false';
function* leaves(root: Node): Generator<Node> {
  for (const c of Array.from(root.childNodes)) {
    if (c.nodeType === 3 || isAtom(c) || (c as HTMLElement).tagName === 'BR') yield c;
    else yield* leaves(c);
  }
}
const lenOf = (n: Node) => (n.nodeType === 3 ? (n.nodeValue ?? '').replace(/​/g, '').length : (n as HTMLElement).tagName === 'BR' ? 1 : (n.textContent ?? '').length);
/** Kök başından (node, offset) noktasına kadar düz metin uzunluğu. */
export function plainOffset(root: HTMLElement, node: Node, offset: number): number {
  const r = document.createRange(); r.selectNodeContents(root);
  try { r.setEnd(node, offset); } catch { return 0; }
  let n = 0;
  const frag = r.cloneContents();
  for (const l of leaves(frag)) n += lenOf(l);
  return n;
}
export function getSel(root: HTMLElement): { s: number; e: number } | null {
  const sel = window.getSelection(); if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return null;
  return { s: plainOffset(root, r.startContainer, r.startOffset), e: plainOffset(root, r.endContainer, r.endOffset) };
}
function pointAt(root: HTMLElement, pos: number): [Node, number] {
  let n = 0;
  const ls = [...leaves(root)];
  for (let k = 0; k < ls.length; k++) {
    const l = ls[k], len = lenOf(l);
    if (l.nodeType === 3) {
      const raw = l.nodeValue ?? '';
      if (pos <= n + len) {
        // sınırda ve sonraki yaprak düz metinse oraya geç (kalın/renkli bölgenin dışına çık)
        if (pos === n + len && k + 1 < ls.length && ls[k + 1].nodeType === 3 && ls[k + 1].parentNode === root) return [ls[k + 1], 0];
        let want = pos - n, i = 0, seen = 0;
        while (i < raw.length && seen < want) { if (raw[i] !== '​') seen++; i++; }
        return [l, i];
      }
    } else if (pos <= n + len && pos > n) {
      const p = l.parentNode!; const idx = Array.prototype.indexOf.call(p.childNodes, l);
      return [p, idx + 1];
    } else if (pos === n && len) {
      const p = l.parentNode!; const idx = Array.prototype.indexOf.call(p.childNodes, l);
      return [p, idx];
    }
    n += len;
  }
  // sona: son öğe biçimli bir öğeyse dışına sıfır genişlikli metin ekle ki yazılan biçimi devralmasın
  const last = root.lastChild;
  if (last && last.nodeType === 1 && (last as HTMLElement).tagName !== 'BR') { const z = document.createTextNode('​'); root.appendChild(z); return [z, 1]; }
  return [root, root.childNodes.length];
}
export function setSel(root: HTMLElement, s: number, e = s) {
  const sel = window.getSelection(); if (!sel) return;
  const r = document.createRange();
  const [sn, so] = pointAt(root, s); r.setStart(sn, so);
  if (e !== s) { const [en, eo] = pointAt(root, e); r.setEnd(en, eo); } else r.collapse(true);
  sel.removeAllRanges(); sel.addRange(r);
}
export const plainLen = (text: string) => { const d = document.createElement('div'); d.innerHTML = toHtml(text); let n = 0; for (const l of leaves(d)) n += lenOf(l); return n; };
export const plainText = (root: HTMLElement) => { let t = ''; for (const l of leaves(root)) t += l.nodeType === 3 ? (l.nodeValue ?? '').replace(/​/g, '') : (l as HTMLElement).tagName === 'BR' ? '\n' : l.textContent ?? ''; return t; };

/** Seçimi bölmek (Enter): imleçten önce ve sonra kalan içerik, biçim işaretleri iki tarafta da kapalı. */
export function splitAt(root: HTMLElement): [string, string] {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return [serialize(root), ''];
  const r = sel.getRangeAt(0);
  const a = document.createRange(); a.selectNodeContents(root); a.setEnd(r.startContainer, r.startOffset);
  const b = document.createRange(); b.selectNodeContents(root); b.setStart(r.endContainer, r.endOffset);
  return [serialize(a.cloneContents()), serialize(b.cloneContents())];
}

/** Yazarken tamamlanan işaretler (**a**, *a*, ~~a~~, ==a==, __a__, `a`, [a](url)) varsa canlı biçime çevrilmeli mi? */
const LIVE = /\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|(?<![*\w])\*[^*\s\n][^*\n]*\*(?![*\w])|__[^_\n]+__|~~[^~\n]+~~|==[^=\n]+==|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/|\/)[^)\s]+\)/;
export function hasLiveMarkup(root: HTMLElement): boolean {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) { if ((n.parentElement?.closest('code'))) continue; if (LIVE.test(n.nodeValue ?? '')) return true; }
  return false;
}

/** Seçimi <code> ile sar ya da kodu kaldır. */
export function toggleCode(root: HTMLElement) {
  const sel = window.getSelection(); if (!sel || !sel.rangeCount) return;
  const r = sel.getRangeAt(0); if (r.collapsed || !root.contains(r.commonAncestorContainer)) return;
  const inCode = (r.startContainer.parentElement?.closest('code'));
  if (inCode && root.contains(inCode)) { inCode.replaceWith(...Array.from(inCode.childNodes)); return; }
  const frag = r.extractContents();
  const c = document.createElement('code'); c.textContent = frag.textContent ?? '';
  r.insertNode(c);
}
