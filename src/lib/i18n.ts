// Interface language (EN / TR). The app is written in English; the TR button translates the visible UI text in place
// (text nodes + placeholder / title / aria-label) with the dictionary in i18n-tr.ts, and EN puts the original text back.
// What the user writes (editor blocks, inputs, contenteditable, notes) is never touched.
// In English mode a few Turkish values that come from the shared database (old categories, notifications written by the
// Turkish app's edge functions) are shown in English.
// The Turkish dictionary is loaded only when TR is chosen (keeps the first load small).
let TR: Record<string, string> = {};
let trLoad: Promise<void> | null = null;
function loadTR() { return (trLoad ??= import('./i18n-tr').then((m) => { TR = m.TR; retranslateAll(); })); }

export type Lang = 'en' | 'tr';
const KEY = 'su-lang';
let lang: Lang = (() => { try { return localStorage.getItem(KEY) === 'tr' ? 'tr' : 'en'; } catch { return 'en'; } })();
const listeners = new Set<(l: Lang) => void>();

export const getLang = () => lang;
export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* private mode */ }
  document.documentElement.lang = l;
  listeners.forEach((f) => f(l));
  if (l === 'tr') void loadTR();
  retranslateAll();
}
export function onLang(f: (l: Lang) => void) { listeners.add(f); return () => { listeners.delete(f); }; }

// ── Dictionaries ──
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DY_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const WORD_TR: Record<string, string> = {};
MONTHS.forEach((m, i) => { WORD_TR[m] = MONTHS_TR[i]; });
MON.forEach((m, i) => { WORD_TR[m] = MON_TR[i]; });
DAYS.forEach((d, i) => { WORD_TR[d] = DAYS_TR[i]; });
DY.forEach((d, i) => { WORD_TR[d] = DY_TR[i]; });
const DATE_WORD = new RegExp(`\\b(${[...MONTHS, ...DAYS, ...MON, ...DY].join('|')})\\b`, 'g');
const M_RE = MONTHS.join('|'), D_RE = DAYS.join('|'), MS_RE = MON.join('|');

/** System texts written in Turkish by the shared edge functions (notifications) → English. Never the user's own words. */
const EN_FIX: Record<string, string> = {
  'Hatırlatıcı': 'Reminder', 'Hatırlatıcı zamanı geldi.': 'Reminder time.', 'Deneme bildirimi ✦': 'Test notification ✦', 'Bildirimler çalışıyor.': 'Notifications are working.',
  'Canlı güncelleme denemesi': 'Live update test', 'Dokunun, içerik paylaşmaya hazır açılsın.': 'Tap to open the content ready to share.', 'Web sitesi': 'Website',
};
const EN_PATTERNS: [RegExp, string][] = [
  [/^(Görev|Etkinlik): Yarın · (.+)$/, '$1: Tomorrow · $2'], [/^(Görev|Etkinlik): Bugün · (.+)$/, '$1: Today · $2'], [/^(Görev|Etkinlik): 15 dakika sonra · (.+)$/, '$1: In 15 minutes · $2'],
  [/^Görev: (.+)$/, 'Task: $1'], [/^Etkinlik: (.+)$/, 'Event: $1'], [/^Yayınlandı · (.+)$/, 'Published · $1'],
  [/^Paylaşma zamanı ✦ · (.+)$/, 'Time to share ✦ · $1'], [/^Yayınlanamadı · (.+)$/, 'Couldn’t publish · $1'], [/^Web sitesi: (.+)$/, 'Website: $1'],
];

/** "prefix rest" → Turkish prefix + translated rest (rest kept when unknown: a record name, a date…). */
// [english prefix, turkish prefix, only in attributes (aria-label / title), where a record name follows]
const PREFIX: [string, string, boolean][] = ([
  ['More actions for ', 'Diğer işlemler: ', true], ['Add subpage to ', 'Alt sayfa ekle: ', true], ['Color for ', 'Renk: ', true], ['Name for ', 'Ad: ', true],
  ['Add for ', 'Ekle: ', true], ['Open ', 'Aç: ', true], ['Edit ', 'Düzenle: ', true], ['Delete group ', 'Grubu sil: ', true], ['Delete ', 'Sil: ', true],
  ['Rename ', 'Yeniden adlandır: ', true], ['Move ', 'Taşı: ', true], ['Show ', 'Göster: ', true], ['Hide ', 'Gizle: ', true], ['Drag ', 'Sürükle: ', true],
  ['Add a task on ', 'Görev ekle: ', true], ['Mark follow-up with ', 'Takip tamam: ', true], ['Remove follow-up for ', 'Takibi kaldır: ', true], ['Theme color ', 'Tema rengi: ', true], ['Remove ', 'Kaldır: ', true],
  ['Expand ', 'Genişlet: ', true], ['An error occurred: ', 'Bir sorun çıktı: ', false],
  ['Unpin ', 'Kaldır: ', true], ['Use ', 'Kullan: ', true], ['Copy ', 'Kopyala: ', true], ['New ', 'Yeni: ', true],
  ['Last: ', 'Son: ', false], ['Created ', 'Oluşturuldu ', false], ['· Edited ', '· Düzenlendi ', false], ['Next: ', 'Sonraki: ', false], ['Show all (', 'Tümünü göster (', false], ['Was due ', 'Son tarihi: ', false], ['Agenda · from ', 'Ajanda · ', false],
  ['Previouspage: ', 'Önceki sayfa: ', true], ['Nextpage: ', 'Sonraki sayfa: ', true], ['Previous page: ', 'Önceki sayfa: ', true], ['Next page: ', 'Sonraki sayfa: ', true],
] as [string, string, boolean][]).sort((a, b) => b[0].length - a[0].length);
const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^(\d+) chosen$/, (m) => `${m[1]} seçili`],
  [/^in (\d+) days?$/, (m) => `${m[1]} gün içinde`],
  [/^(\d+) days? ago$/, (m) => `${m[1]} gün önce`],
  [/^·?\s*every (\d+) days$/, (m) => `${m[0].startsWith('·') ? '· ' : ''}${m[1]} günde bir`],
  [/^(.+), (\d+) kinds of entries$/, (m) => `${toTurkish(m[1]) ?? m[1]}, ${m[2]} tür kayıt`],
  [/^(.+): edit$/, (m) => `${TR[m[1]] ?? m[1]}: düzenle`],
  [/^(.+) by default$/, (m) => `${toTurkish(m[1]) ?? m[1]} · varsayılan`],
  [/^(.+) to my templates$/, (m) => `${toTurkish(m[1]) ?? m[1]} → şablonlarıma`],
  [/^(-?\d+)°, (.+?)\. (.+)\.$/, (m) => { const u = m[2][0].toUpperCase() + m[2].slice(1); return `${m[1]}°, ${(toTurkish(u) ?? m[2]).toLocaleLowerCase('tr')}. ${toTurkish(m[3]) ?? m[3]}.`; }],
  [/^Notifications, (\d+) unread$/, (m) => `Bildirimler, ${m[1]} okunmamış`],
  [/^No activity on this project for (\d+) days\.?$/, (m) => `Bu projede ${m[1]} gündür hareket yok.`],
  [/^Open collection · (\d+) artworks$/, (m) => `Koleksiyonu aç · ${m[1]} eser`],
  [/^· (\d+) artworks$/, (m) => `· ${m[1]} eser`],
  [/^Was planned for (.+)$/, (m) => `${toTurkish(m[1]) ?? m[1]} için planlanmıştı`],
  [/^Planned for (.+)$/, (m) => `${toTurkish(m[1]) ?? m[1]} için planlı`],
  [/^Application closes (.+)$/, (m) => `Başvuru kapanıyor: ${toTurkish(m[1]) ?? m[1]}`],
  [/^(\d+) of (\d+) today$/, (m) => `bugün ${m[1]} / ${m[2]}`], [/^(\d+) more today$/, (m) => `bugün ${m[1]} tane daha`], [/^(\d+) of the last (\d+)$/, (m) => `son ${m[2]} kez: ${m[1]}`],
  [/^since (.+)$/, (m) => `${toTurkish(m[1]) ?? m[1]} gününden beri`],
  [/^Every (week|\d+ weeks) on ((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:, \w{3})*)$/, (m) => `${m[1] === 'week' ? 'Her hafta' : `${parseInt(m[1])} haftada bir`}: ${m[2].split(', ').map((d) => toTurkish(d) ?? d).join(', ')}`],
  [/^Every (month|\d+ months) on (?:day (\d+)|the last day)$/, (m) => `${m[1] === 'month' ? 'Her ay' : `${parseInt(m[1])} ayda bir`}, ${m[2] ? `${m[2]}. gün` : 'son gün'}`],
  [/^Every (month|\d+ months) on the (first|second|third|fourth|last) (\w+day)$/, (m) => `${m[1] === 'month' ? 'Her ay' : `${parseInt(m[1])} ayda bir`}, ${({ first: 'ilk', second: 'ikinci', third: 'üçüncü', fourth: 'dördüncü', last: 'son' } as Record<string, string>)[m[2]]} ${(toTurkish(m[3]) ?? m[3]).toLocaleLowerCase('tr')}`],
  [/^Every (\d+) (day|week|month|year)s$/, (m) => `${m[1]} ${({ day: 'günde', week: 'haftada', month: 'ayda', year: 'yılda' } as Record<string, string>)[m[2]]} bir`],
  [/^(\d+) left, (\d+) done$/, (m) => `${m[1]} kaldı, ${m[2]} bitti`],
  [/^(\d+) images?, (\d+) videos?$/, (m) => `${m[1]} görsel, ${m[2]} video`],
  [/^(\d+) images?$/, (m) => `${m[1]} görsel`],
  [/^(\d+) tasks?$/, (m) => `${m[1]} iş`],
  [/^(\d+) artworks\. You can also search by colour\.$/, (m) => `${m[1]} eser. Renge göre de arayabilirsin.`],
  [/^(\d+) marks? today$/, (m) => `Bugün ${m[1]} iz`],
  [/^(\d+) minutes of painting$/, (m) => `${m[1]} dakikalık boyama`],
  [/^(\d+) minutes$/, (m) => `${m[1]} dakika`],
  [/^(\d+) days? left$/, (m) => `${m[1]} gün kaldı`],
  [/^(\d+) older tasks are waiting →$/, (m) => `${m[1]} eski iş bekliyor →`],
  [/^(\d+) times postponed$/, (m) => `${m[1]} kez ertelendi`],
  [/^(\d+) days overdue$/, (m) => `${m[1]} gün gecikti`],
  [/^Most things get done on (\w+): (\d+) of (\d+)\.$/, (m) => `İşlerin en çok ${(toTurkish(m[1]) ?? m[1]).toLocaleLowerCase('tr')} günü bitiyor: ${m[3]} işin ${m[2]} tanesi.`],
  [/^(\w+) painting$/, (m) => `${toTurkish(m[1]) ?? m[1]} tablosu`],
  [/^Thing (\d)$/, (m) => `${m[1]}. şey`],
  [/^(\d+) chosen$/, (m) => `${m[1]} seçili`],
  [/^(.+) \(((?:⌘|⇧).{1,3}|Tab)\)$/, (m) => `${toTurkish(m[1]) ?? m[1]} (${m[2]})`],
  [/^(.+) views$/, (m) => `${TR[m[1]] ?? m[1]} görünümleri`],
];
function toTurkish(s: string, attr = false): string | null {
  const hit = TR[s];
  if (hit !== undefined) return hit;
  let m: RegExpMatchArray | null;
  // Saturday, November 28, 2026 → 28 Kasım 2026 Cumartesi
  if ((m = s.match(new RegExp(`^(${D_RE}), (${M_RE}) (\\d{1,2}), (\\d{4})$`)))) return `${m[3]} ${WORD_TR[m[2]]} ${m[4]} ${WORD_TR[m[1]]}`;
  if ((m = s.match(new RegExp(`^(${D_RE}), (${M_RE}) (\\d{1,2})$`)))) return `${m[3]} ${WORD_TR[m[2]]} ${WORD_TR[m[1]]}`;
  if ((m = s.match(new RegExp(`^(${M_RE}) (\\d{1,2}), (\\d{4})$`)))) return `${m[2]} ${WORD_TR[m[1]]} ${m[3]}`;
  if ((m = s.match(new RegExp(`^(${M_RE}|${MS_RE}) (\\d{1,2})$`)))) return `${m[2]} ${WORD_TR[m[1]]}`;
  // Good evening Su → İyi akşamlar Su
  if ((m = s.match(/^(Good (?:morning|afternoon|evening|night)|Hello)([\s,].*)$/)) && TR[m[1]]) return TR[m[1]] + m[2];
  // 3 overdue tasks… → 3 gecikmiş görev…
  if ((m = s.match(/^([\d.,]+)\s+(.+)$/)) && TR[m[2]]) return `${m[1]} ${TR[m[2]]}`;
  // UI prefixes followed by a name or a date: "More actions for X" → "Diğer işlemler: X"
  for (const [pre, tr, attrOnly] of PREFIX) {
    if ((attr || !attrOnly) && s.startsWith(pre) && s.length > pre.length) { const rest = s.slice(pre.length); return tr + (toTurkish(rest) ?? rest); }
  }
  for (const [re, f] of PATTERNS) { const mm = s.match(re); if (mm) return f(mm); }
  // "A · B · C": translate each part
  if (s.includes(' · ')) {
    const parts = s.split(' · '); let changed = false;
    const out = parts.map((x) => { const tt = x.trim(); const r = tt ? toTurkish(tt) : null; if (r) { changed = true; return x.replace(tt, r); } return x; });
    if (changed) return out.join(' · ');
  }
  // leading emoji / flag kept: "🇺🇸 Thanksgiving Day"
  if ((m = s.match(/^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F)+\s*)(.+)$/u)) && TR[m[2]]) return m[1] + TR[m[2]];
  // trailing " →", ":" or "…" kept
  if ((m = s.match(/^(.+?)(\s*(?:→|:|…|\.\.\.))$/)) && TR[m[1]]) return TR[m[1]] + m[2];
  // text made of dates, numbers and separators only
  if (/^[\w\s,·:–\-/()]+$/.test(s) && DATE_WORD.test(s)) { DATE_WORD.lastIndex = 0; return s.replace(DATE_WORD, (w) => WORD_TR[w] ?? w); }
  DATE_WORD.lastIndex = 0;
  return null;
}
function toEnglishFix(s: string): string | null {
  const hit = EN_FIX[s];
  if (hit !== undefined) return hit;
  for (const [re, rep] of EN_PATTERNS) if (re.test(s)) return s.replace(re, rep).replace(/^Görev: /, 'Task: ').replace(/^Etkinlik: /, 'Event: ');
  return null;
}
/** Translate one UI string for the current language (null = leave as is). Exported for code that builds text itself. */
export function t(s: string): string { const r = lang === 'tr' ? toTurkish(s.trim()) : toEnglishFix(s.trim()); return r ?? s; }

// ── The user's own words: never translated ──
// Every text that comes from the user's records (titles, notes, names, categories, collection names and descriptions,
// renamed labels…) is collected from the data cache; a text node or attribute equal to one of them is left exactly as written.
let USER = new Set<string>();
const CONTENT_KEYS = new Set(['title', 'name', 'body', 'description', 'label', 'text', 'caption', 'notes', 'note', 'category', 'organization', 'location',
  'display_name', 'summary', 'technique', 'medium', 'dimensions', 'edition', 'requirements', 'artwork_requirements', 'fee_note', 'icon', 'hint', 'city', 'account_name', 'filename', 'original_name']);
function collect(v: unknown, key: string | null, out: Set<string>, depth: number) {
  if (depth > 9 || v == null) return;
  if (typeof v === 'string') { if (key !== null && CONTENT_KEYS.has(key)) { const tt = v.trim(); if (tt) { out.add(tt); tt.split('\n').forEach((l) => { const x = l.trim(); if (x) out.add(x); }); } } return; }
  if (Array.isArray(v)) { v.forEach((x) => collect(x, key, out, depth + 1)); return; }
  if (typeof v === 'object') for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (k === 'renames' || k === 'names') { for (const y of Object.values((x ?? {}) as Record<string, unknown>)) if (typeof y === 'string' && y.trim()) out.add(y.trim()); continue; }
    collect(x, k, out, depth + 1);
  }
}
/** Rebuilds the protected set from cached query data (called by the data layer when the cache changes). */
export function setUserData(datas: unknown[]) {
  const next = new Set<string>();
  datas.forEach((d) => collect(d, null, next, 0));
  let changed = next.size !== USER.size;
  if (!changed) for (const x of next) if (!USER.has(x)) { changed = true; break; }
  USER = next;
  if (import.meta.env.DEV) (window as unknown as { __suUser?: Set<string> }).__suUser = USER;
  if (changed) retranslateAll();
}
/** App placeholders saved as titles are not the user's words. */
const APP_DEFAULTS = new Set(['Untitled page', 'Untitled', 'Untitled artwork', 'New group', 'New idea', 'All', 'Gallery', 'Ideas']);
/** Places that only ever hold the app's own words, even when a record happens to have the same name. */
const APP_UI = '[data-ui], .panel-head > .more';
/** A journal day is saved under its date; a date is not the user's wording either. */
const DAY_TITLE = new RegExp(`^(${D_RE}), (${M_RE}) \\d{1,2}, \\d{4}$`);
const isUser = (s: string) => USER.has(s) && !APP_DEFAULTS.has(s) && !DAY_TITLE.test(s);

// ── DOM engine ──
/** The English source of a text node even while it shows Turkish (layout keys, renames and hidden buttons stay language-independent). */
export function sourceText(n: Text) { const tt = (n.nodeValue ?? '').trim(); const st = TEXT.get(n); return st && tt === st.applied ? st.orig : tt; }
interface St { orig: string; applied: string }
const TEXT = new WeakMap<Text, St>();
const ATTR = new WeakMap<Element, Record<string, St>>();
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;
const SKIP = 'script, style, textarea, input, select, option, code, pre, [contenteditable="true"], [contenteditable=""], .blocks, .rt, .cv-note, .no-i18n';

function want(orig: string, attr = false) { return lang === 'tr' ? toTurkish(orig, attr) : toEnglishFix(orig); }

function doText(n: Text) {
  const cur = n.nodeValue ?? '', tt = cur.trim();
  if (!tt || !/\p{L}/u.test(tt)) return;
  const p = n.parentElement;
  if (!p) return;
  if (p.tagName === 'OPTION' && p.hasAttribute('value') ? p.closest('.no-i18n') : p.closest(SKIP)) return;
  const st = TEXT.get(n);
  const orig = st && tt === st.applied ? st.orig : tt;
  const w = isUser(orig) && !p.closest(APP_UI) ? null : want(orig);
  if (w && w !== orig) {
    if (tt !== w) n.nodeValue = cur.replace(tt, w);
    TEXT.set(n, { orig, applied: w });
  } else {
    if (st && tt === st.applied && tt !== orig) n.nodeValue = cur.replace(tt, orig);
    TEXT.delete(n);
  }
}
function doAttrs(el: Element) {
  if (el.closest('.no-i18n')) return;
  let rec = ATTR.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v || !/\p{L}/u.test(v)) continue;
    const st = rec?.[a];
    const orig = st && v === st.applied ? st.orig : v;
    const w = isUser(orig) && !el.closest(APP_UI) ? null : want(orig, true);
    if (w && w !== orig) {
      if (v !== w) el.setAttribute(a, w);
      rec = rec ?? {}; rec[a] = { orig, applied: w }; ATTR.set(el, rec);
    } else if (st) {
      if (v === st.applied && v !== orig) el.setAttribute(a, orig);
      delete rec![a];
    }
  }
}
function walk(root: Node) {
  if (root.nodeType === 3) { doText(root as Text); return; }
  if (root.nodeType !== 1 && root.nodeType !== 11) return;
  if (root.nodeType === 1) {
    const el = root as Element;
    if (el.matches(SKIP)) { if (el.matches('input, textarea, select')) doAttrs(el); return; }
    doAttrs(el);
  }
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && (n as Element).matches(SKIP) && !(n as Element).matches('input, textarea, select, option') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let n: Node | null;
  while ((n = tw.nextNode())) { if (n.nodeType === 3) doText(n as Text); else doAttrs(n as Element); }
}
let active = false;
function retranslateAll() { if (active) { pause(); queue.clear(); walk(document.body); resume(); } }

let obs: MutationObserver | null = null;
let queue = new Set<Node>(), raf = 0;
function flush() {
  raf = 0;
  const q = queue; queue = new Set();
  pause();
  q.forEach((n) => { if (n.isConnected) walk(n); });
  resume();
  if (queue.size && !raf) raf = requestAnimationFrame(flush);
}
function pause() { obs?.takeRecords().forEach(record); obs?.disconnect(); }
function resume() { obs?.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] }); }
function record(m: MutationRecord) {
  if (m.type === 'childList') m.addedNodes.forEach((n) => queue.add(n));
  else queue.add(m.target);
}

/** Starts the translator once (main.tsx). Cheap when nothing needs translating. */
export function startI18n() {
  if (active) return;
  active = true;
  document.documentElement.lang = lang;
  obs = new MutationObserver((ms) => { ms.forEach(record); if (!raf) raf = requestAnimationFrame(flush); });
  if (lang === 'tr') void loadTR();
  walk(document.body);
  resume();
}
