// Which element of the page is made of what. Existing class names get the new materials here, so every page wears them.
// New parts say it themselves: data-g="row", data-r="is" (its colour), data-v="0.4" (how full).
import { K } from './glsl';
import type { Renk } from './pal';

export type Mat = { name: string; k: number; renk?: Renk; deep?: boolean; row?: number; row2?: number; v?: number; seed?: number; st?: number; grow?: number; halo?: boolean; top?: number; plain?: boolean; /** the big words of a page, cut from glass (yazi.ts) */ yazi?: boolean };
const pane: Mat = { name: 'panel', k: K.panel }, row: Mat = { name: 'row', k: K.row, row: 0 }, pip: Mat = { name: 'row', k: K.row }, field: Mat = { name: 'field', k: K.field },
  boya: Mat = { name: 'boya', k: K.boya, deep: true }, cam: Mat = { name: 'cam', k: K.cam }, krom: Mat = { name: 'krom', k: K.krom }, nav: Mat = { name: 'nav', k: K.nav }, drop: Mat = { name: 'drop', k: K.drop },
  tube: Mat = { name: 'tube', k: K.tube }, tubeV: Mat = { name: 'tube', k: K.tubeV }, sphere: Mat = { name: 'sphere', k: K.sphere, row: 0 }, medal: Mat = { name: 'medal', k: K.medal, v: 5 }, toggle: Mat = { name: 'toggle', k: K.toggle },
  yazi: Mat = { name: 'yazi', k: -1, yazi: true },
  frame: Mat = { name: 'frame', k: K.frame, v: 6, row: 0 }, paint: Mat = { name: 'paint', k: -1 },
  tablo: Mat = { name: 'frame', k: K.frame, v: 8, row: 1, top: 8 }, kagit: Mat = { name: 'frame', k: K.frame, v: 8, row: 2, top: 8 };
const danger: Mat = { ...boya, name: 'boya', renk: 'is' };

export const NAMED: Record<string, Mat> = {
  panel: pane, pop: { ...pane, name: 'pop', v: 0.76, plain: true }, row, pip, field, boya, cam, krom, nav, drop, tube, tubeV, sphere, medal, toggle, frame, paint, tablo, kagit, danger,
  /** a chrome ring of the notebook and a chrome wire, for a leaf that hangs in rings of its own */
  halka: { name: 'frame', k: K.ring }, tel: { ...frame, v: 2 },
  /** a block of glass that rises out of the screen: a desktop tool, a bar in it, a small stone */
  blok: { name: 'blok', k: K.blok, v: 22 }, cubuk: { name: 'blok', k: K.blok, v: 7 }, tas: { name: 'blok', k: K.blok, v: 10 },
  dial: { name: 'sphere', k: K.sphere }, marble: { name: 'marble', k: K.marble }, write: { name: 'boya', k: K.write }, medalKalin: { ...medal, v: 9 },
};
/** first match wins */
export const MATERIALS: [string, Mat][] = [
  ['.home-date h1 a, .topbar h1 > .h-ad, .phead h1 > .h-ad, .aksam h1, .ay-tablo h1 > span, h1.page-title', yazi],
  // switches, ticks, tubes
  ['.check.ghost', paint],
  ['.check, .db-check, .art-check, .pgal-check', drop],
  ['.prog', tube],
  ['.switch, input[type="checkbox"].sw', toggle],
  // buttons
  ['.cr-new, .btn.yaz', { name: 'boya', k: K.write }],
  // three kinds, by what a button does (owner, 27 Dec 2026). Painted: the main thing to do, and what is chosen
  ['.btn-danger', danger],
  ['.btn-primary, .btn-teal, .cr-new, .fx-b.on.main, .eb-btn.on, .alet-b.on', boya],
  [':is(.chip, .pill-t, .db-tab, .cr-act, .mood-f).on, .seg :is(.on, [aria-selected="true"]), .ptabs :is(.on, .active), .ed-tabs .on, .tasks-filter button.on, .chip[aria-pressed="true"], .chip.active, .lm-seg .on', boya],
  ['.btn-link', paint],
  // coloured chrome ring with a pale face: round tools that begin something (talk, draw, shuffle, search, add)
  ['.krom, .eb-ek, .eb > .mik-b:not(.on), .search-btn, .bell, .ed-toggle, .cr-medal-top, .mik, .btn.icon-btn:not(.btn-ghost, .btn-glass)', krom],
  // clear glass: all that finishes, closes, deletes, turns or stands second
  ['.btn, .icon-only, .chip, .seg button, .seg a, .ptabs a, .ptabs button, .db-tab, .ed-tabs button, .tasks-filter button, .cr-act, .pill, .tag-chip, .date-chip, .hc-types button, .sub-btn, .lm-seg button, .tr-del, .eb-btn, .alet-b, .ses-s, .pn-el button, .pn-geri', cam],
  // fields
  ['input.input, select.select, textarea.textarea, .tag-addbtn, .cr-search, .art-search, .qadd, .plan-add, .goal, .wl-add input, .journal-start, .db-search, .sub-input', field],
  // big boxes
  ['.glass.panel, .cr-hero, .capture.glass, .auth-card, .hg-add, .bulkbar, .bulk-bar, .fu-panel, .cr-login', pane],
  // pictures in chrome
  ['.strip-item, .fromday-img, .gal-item, .picon, .pgal-item, .art-hero-img, .art-mini, .mosaic', frame],
  // rows and cards, each in its own box
  ['.task-row, .todo-row, .plan-row, .routine, .idea-it, .agenda-mini .it, .now-card, .inbox-item, .bk-row, .tpl-row, .fu-row, .lp-it, .imp-row, .def-row, .lrow, .link-card, .file-card, .db-li, .acc-row, .rec-item, .trash-list > *, .auto-list > *, .welcome-step, .date-row, .hol-banner, .warn-box, .link-block, .wl-items > :not(.small)', pip],
  ['.glass.card, .card, .kcard, .opp-card, .page-card, .pcard, .proj-card, .stat, .kit-card, .db-card, .db-gcard, .note-card, .col-card, .def-box, .auto-build, .bk-drive, .acct-danger, .dropzone, .callout, .sum-card, .week-strip .wd, .wchip, .dgrid-h, .kanban .kcol, .pipe-col, .db-group, .tl-body, .aotd, .cv-note, .cv-link, .look-it, .tool, .cal-cell', row],
];
/** small pop-ups have their own near-opaque face from CSS: nothing of the page below may shine through their words */
export const POPS = '.cmenu, .acilir:not(.boyali), .tag-sugg, .toasts, .su-tip, .icon-grid, .icon-pick .pop, .lightbox, .print-root, .db-pick, .db-addview-m, .hp-p, .fx-bar, .cr-intro, .sync-blk > header';

/** a writing line inside a box that is already a field: no second frame */
const BARE = '.plan-add input, .qadd input, .cr-search input, .akil textarea, .db-search input, .art-search input, .tag-addbtn input, .wl-add .bare, .cmdk input, .bt-link input, [data-g="field"] input, [data-g="field"] textarea';
const cache = new Map<string, Mat | null>();
export function materialOf(el: HTMLElement): Mat | null {
  const g = el.dataset.g; if (g) return g === 'none' ? null : NAMED[g] ?? null;
  if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.matches(BARE)) return null;
  const key = `${el.tagName} ${el.className} ${el.parentElement?.className ?? ''}`;
  // the parent decides for a few rules, so it is part of the key
  let m = cache.get(key);
  if (m === undefined) { m = null; for (const [s, x] of MATERIALS) if (el.matches(s)) { m = x; break; } if (!m && el.hasAttribute('data-paint')) m = paint; if (cache.size > 3000) cache.clear(); cache.set(key, m); }
  return m;
}
