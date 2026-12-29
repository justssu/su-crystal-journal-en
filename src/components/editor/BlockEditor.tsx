// The block editor of project pages, free pages and the journal.
// One handle per block: pull it and the block goes anywhere, between the lines (a bright line shows where) or freely on the page (serbest.ts: the lines flow round it);
// touch it and its menu opens. "/" and + add things, Markdown signs work, chosen words get a bubble, pasted links and lists become blocks.
// Saves by itself 600 ms after the last key, and with keepalive when the page closes.
import { Zaman } from '../Zaman';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent as RCE, type KeyboardEvent as RKE, type MouseEvent as RME, type PointerEvent as RPE } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, AudioLines, CalendarClock, Check, CheckSquare, ChevronRight, ClipboardCopy, Code2, Columns2, Copy, CornerUpLeft, FilePlus2, FileText, FolderInput, GripVertical, Heading1, Heading2, Heading3, ImagePlus, Link2, List, ListOrdered, ListTodo, Minus, Move, MoveHorizontal, Palette, Paperclip, Plus, Quote, RefreshCw, Sparkle, Terminal, Trash2, Type } from 'lucide-react';
import { addToGallery, uploadFile, useFiles, usePageBlocks, useSignedUrl, useTasks } from '../../lib/data';
import { keepaliveUpsert, supabase } from '../../lib/supabase';
import type { BlockType, FileRec, Page, PageBlock } from '../../lib/types';
import { useEditors } from '../Editors';
import { TaskRow } from '../TaskRow';
import { Dialog, useToast } from '../ui';
import { MediaSources, Thumb } from '../Media';
import { useProjectGallery } from '../../pages/project/Gallery';
import { PAGE_TOKEN } from './inline';
import { EmbedBlock, FormatBubble, PasteChoice, splitLines, type Fmt, type Preset } from './blockParts';
import { gor, ailesi, akit, ayir, BIRIM, kutuNo, yeriniAl, yerlestir, type Kutu } from './serbest';
import { Acilir, birakma, yeniKapandi } from '../Acilir';
import { plainWords } from '../../lib/memories';
import { useSoz } from '../../su19/ses/SesCalar';
import { GlassLayer } from '../../su19/parts';
import { play } from '../../su19/sound';
import { hot } from '../../su19/engine';
import { parseDateText, type ParsedDate } from '../../lib/dateParse';
import { toInstant } from '../../lib/dates';
import { EXTRA_BLOCKS, ExtraBlock, extraSlash, type ExtraProps } from './extraBlocks';
import { RichText, areaEd, type Ed } from './RichText';
import { COLOR_RESET, toggleCode } from './rich';
import { kayitAc } from '../../su19/ses/SesKaydi';
import { kaydedilir } from '../../su19/ses/kayitci';
import { DosyaCalar, YoldakiSesler } from '../../su19/ses/SesCalar';
import { kendiSesi } from '../../su19/ses/depo';
import { ara, EditorBar, InsertMenu, Renkler, SHORTCUT_TYPES, useEditorPrefs, type BarState, type Fmt2 } from './toolbar';

export type PageLite = Pick<Page, 'id' | 'title' | 'icon' | 'parent_id' | 'project_id'> & { journal_day?: string | null };
export type Op = { before: PageBlock | null; after: PageBlock | null };
type PickType = 'image' | 'file' | 'task' | 'page';
/** `dis`: beside a whole row of columns, not in one of them */
type Hedefi = { id: string; pos: 'before' | 'after'; dis?: boolean } | null;
/** width of the handle in front of a block */
const TUTAMAC = 26;

const TEXT_TYPES: BlockType[] = ['text', 'h1', 'h2', 'h3', 'bullet', 'numbered', 'todo', 'quote', 'callout', 'toggle', 'code'];
const isText = (t: BlockType) => TEXT_TYPES.includes(t);
const BLOCK_MENU: [BlockType, string, typeof Type, string][] = [
  ['text', 'Text', Type, 'paragraph plain yazı metin düz'], ['h1', 'Title', Heading1, 'heading 1 h1 # başlık'], ['h2', 'Heading', Heading2, 'heading 2 subtitle h2 ## alt başlık'], ['h3', 'Small heading', Heading3, 'heading 3 h3 ### küçük başlık'],
  ['bullet', 'Bulleted list', List, 'bullet ul - madde liste'], ['numbered', 'Numbered list', ListOrdered, 'numbered ol 1. numaralı liste'], ['todo', 'Checklist', CheckSquare, 'to do todo check [] yapılacak onay kutusu görev liste'],
  ['quote', 'Quote', Quote, 'quote > alıntı'], ['callout', 'Note box', Sparkle, 'callout note highlight not kutusu'],
  ['toggle', 'Folding list', ChevronRight, 'toggle collapse dropdown accordion details >> açılır katlanır'], ['code', 'Code', Terminal, 'code snippet ``` kod'], ['divider', 'Line', Minus, 'divider hr --- çizgi ayraç'],
  ['image', 'Picture or video', ImagePlus, 'image photo picture gallery fotoğraf resim görsel video'], ...(kaydedilir ? [['ses' as BlockType, 'Record voice', AudioLines, 'record voice sound audio ses kaydet kayıt'] as [BlockType, string, typeof Type, string]] : []), ['file', 'File', Paperclip, 'file attachment pdf dosya belge'], ['link', 'Link card', Link2, 'link url bookmark bağlantı'],
  ['embed', 'Video, music or map', Code2, 'embed video youtube spotify iframe harita müzik'],
  ['task', 'Task', ListTodo, 'task todo görev'], ['subpage' as BlockType, 'New subpage', FilePlus2, 'subpage new page child alt sayfa'], ['page', 'Page link', FileText, 'page link existing sayfa bağlantısı'],
  ...EXTRA_BLOCKS,
];
const MD: [RegExp, BlockType, Partial<PageBlock['content']>?][] = [
  [/^```/, 'code'], [/^>> /, 'toggle', { collapsed: false }], [/^### /, 'h3'], [/^## /, 'h2'], [/^# /, 'h1'], [/^[-*] /, 'bullet'], [/^1[.)] /, 'numbered'],
  [/^\[ ?\] /, 'todo', { checked: false }], [/^\[x\] /i, 'todo', { checked: true }], [/^> /, 'quote'],
];
const PLACEHOLDER: Partial<Record<BlockType, string>> = { h1: 'Title', h2: 'Heading', h3: 'Small heading', bullet: 'List item', numbered: 'List item', todo: 'To do', quote: 'Quote', callout: 'An important note', toggle: 'Folding list', code: 'Code' };

const toRow = (b: PageBlock) => ({ id: b.id, page_id: b.page_id, type: b.type, content: b.content, file_id: b.file_id, task_id: b.task_id, ref_page_id: b.ref_page_id, position: b.position });
const uid = () => crypto.randomUUID();

export function BlockEditor({ pageId, projectId, pages, onOpenPage, onOps, onText, autoStart, kagit, tasi, cubuk, geri, hazirla }: {
  /** The journal's paper: a touch on an empty place writes right there. */ kagit?: boolean;
  /** Moving mode: a block is pulled by its whole body. */ tasi?: boolean;
  /** Where the tools stand, if not above the text (null: not there yet). */ cubuk?: HTMLElement | null;
  /** Undo and redo in the line of tools. */ geri?: { step: (d: 'undo' | 'redo') => void; canUndo: boolean; canRedo: boolean };
  /** Waits until the page itself is saved; gives its number. */ hazirla?: () => Promise<string>;
  /** Boş sayfada ilk bloğu hemen açıp odaklar. */ autoStart?: boolean;
  pageId: string; projectId: string | null; pages: PageLite[]; onOpenPage: (id: string) => void;
  /** Her kaydedilen değişiklik (geri al/yinele ve geri bağlantılar için). */ onOps?: (ops: Op[]) => void;
  /** Bloklar değişince (içindekiler tablosu için). */ onText?: (blocks: PageBlock[]) => void;
}) {
  const q = usePageBlocks(pageId);
  const qc = useQueryClient();
  const toast = useToast();
  const L = useSoz();
  const [list, setListS] = useState<PageBlock[]>([]);
  const listRef = useRef<PageBlock[]>([]);
  const dirty = useRef(new Set<string>());
  const gone = useRef(new Set<string>());
  const saved = useRef(new Map<string, PageBlock>());
  const timer = useRef(0);
  const inputs = useRef(new Map<string, Ed>());
  const lastFocus = useRef<string | null>(null);
  const [prefs, setPrefs] = useEditorPrefs();
  const [fmtSt, setFmtSt] = useState({ b: false, i: false, u: false, s: false, code: false, link: false, hasSel: false });
  // Yeni alt sayfa: sayfa listesi yenilenince (güncel onOpenPage ile) aç
  const [openAfter, setOpenAfter] = useState<string | null>(null);
  useEffect(() => { if (openAfter && pages.some((p) => p.id === openAfter)) { setOpenAfter(null); onOpenPage(openAfter); } }, [openAfter, pages, onOpenPage]);
  const focusReq = useRef<{ id: string; at: number | 'end'; end?: number; /** only if the caret was lost on the way */ yoksa?: boolean } | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  /** the open menu of one block or free box */
  const [blokM, setBlokM] = useState<{ id: string; el: HTMLElement; ek?: boolean } | null>(null);
  const [baglanti, setBaglanti] = useState(0);
  const [slashSel, setSlashSel] = useState(0);
  const [picker, setPicker] = useState<{ type: PickType; id: string } | null>(null);
  const [mention, setMention] = useState<{ id: string; start: number; end: number; q: string } | null>(null);
  const [mentionSel, setMentionSel] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set()), [cokR, setCokR] = useState<HTMLElement | null>(null);
  const pasteRange = useRef<Range | null>(null);
  const [paste, setPaste] = useState<{ id: string; i: number; url: string; s: number; e: number } | null>(null);
  /** the block (or `k:` box) in her hand */
  const [drag, setDrag] = useState<string | null>(null);
  const kag = useRef<HTMLDivElement>(null), cizgi = useRef<HTMLDivElement>(null), golge = useRef<HTMLDivElement>(null);
  const canli = useRef<{ k: string; x: number; y: number; w?: number } | null>(null), duzen = useRef<Kutu[]>([]), surdu = useRef(0);
  const hz = useRef(hazirla); hz.current = hazirla;
  const mentionIds = useRef<Set<string> | null>(null);
  const [dateSug, setDateSug] = useState<{ id: string; start: number; end: number; p: ParsedDate } | null>(null);
  /** "@yarın 10:00" → tarih çipi + hatırlatmalı görev (reminders). */
  async function acceptDate() {
    const d = dateSug; setDateSug(null); if (!d) return;
    const b = listRef.current.find((x) => x.id === d.id); if (!b) return;
    const v = b.content.text ?? '';
    const iso = d.p.time ? `${d.p.day} ${d.p.time}` : d.p.day;
    const token = `{d:${iso}|${d.p.label}} `;
    const text = v.slice(0, d.start) + token + v.slice(d.end);
    change(b.id, { content: { ...b.content, text } }, true);
    focusReq.current = { id: b.id, at: d.start + token.length };
    const title = text.replace(/\{d:[^}]*\}/g, '').replace(/\[\[page:[^|\]]+\|([^\]]*)\]\]/g, '$1').replace(/[*_~=`]/g, '').trim().slice(0, 200) || 'Reminder';
    try {
      const at = toInstant(d.p.day, d.p.time ? Number(d.p.time.slice(0, 2)) * 60 + Number(d.p.time.slice(3)) : 9 * 60);
      const ins = await supabase.from('tasks').insert({ title, due_date: d.p.day, project_id: projectId, ...(d.p.time ? { starts_at: at, ends_at: new Date(new Date(at).getTime() + 30 * 60000).toISOString() } : {}) }).select('id').single();
      if (ins.error) throw ins.error;
      const r = await supabase.from('reminders').insert({ task_id: ins.data.id, remind_at: at, label: 'From a page' });
      if (r.error) throw r.error;
      ['tasks', 'cal', 'reminders'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.ok(`Reminder set · ${d.p.label}`);
    } catch (x) { toast.fail(x); }
  }

  const setList = useCallback((next: PageBlock[]) => { listRef.current = next; setListS(next); onText?.(next); }, [onText]);

  useEffect(() => {
    if (!q.data) return;
    for (const b of q.data) if (!dirty.current.has(b.id)) saved.current.set(b.id, b);
    const local = listRef.current.filter((b) => dirty.current.has(b.id));
    const merged = [...q.data.filter((b) => !b.content.ink && !dirty.current.has(b.id) && !gone.current.has(b.id)), ...local].sort((a, b) => a.position - b.position);
    setList(merged);
  }, [q.data, setList]);

  const started = useRef(false);
  useEffect(() => {
    if (autoStart && !started.current && q.data && q.data.length === 0 && listRef.current.length === 0) { started.current = true; insertAt(-1, { type: 'text' }); }
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback(async (ids: string[]) => {
    const rows = (ids.map((id) => listRef.current.find((b) => b.id === id)).filter(Boolean) as PageBlock[]).filter((b) => !taslak(b));
    if (!rows.length) return;
    const ops: Op[] = rows.map((r) => ({ before: saved.current.get(r.id) ?? null, after: r }));
    // a save that failed is tried again by itself: her words are never left only on the screen
    const olmadi = (x: unknown) => { toast.fail(x); if (!timer.current) timer.current = window.setTimeout(() => { timer.current = 0; void flushRef.current(); }, 8000); };
    let sayfa: string | undefined; try { sayfa = await hz.current?.(); } catch (x) { olmadi(x); return; }
    const { error } = await supabase.from('page_blocks').upsert(rows.map((r) => ({ ...toRow(r), ...(sayfa ? { page_id: sayfa } : {}) })), { onConflict: 'id' });
    if (error) { olmadi(error); return; }
    for (const r of rows) {
      if (listRef.current.find((b) => b.id === r.id) === r) dirty.current.delete(r.id);
      saved.current.set(r.id, r);
    }
    bellek(rows);
    onOps?.(ops);
    qc.invalidateQueries({ queryKey: ['pages'] });
    void syncMentions();
  }, [toast, onOps, qc]); // eslint-disable-line react-hooks/exhaustive-deps

  /** the page as it is saved also stands in the memory of the app: an older answer that is still on its way cannot take her new words off the screen */
  function bellek(rows: PageBlock[], giden: string[] = []) {
    const key = ['blocks', pageId], yeni = new Map(rows.map((r) => [r.id, r])); void qc.cancelQueries({ queryKey: key });
    qc.setQueryData<PageBlock[]>(key, (old) => old && [...old.filter((b) => !yeni.has(b.id) && !giden.includes(b.id)), ...rows].sort((a, b) => a.position - b.position));
  }
  async function syncMentions() {
    const want = new Set<string>();
    for (const b of listRef.current) for (const m of (b.content.text ?? '').matchAll(PAGE_TOKEN)) if (m[1] !== pageId) want.add(m[1]);
    if (!mentionIds.current) {
      const { data } = await supabase.from('entity_links').select('to_id').eq('from_type', 'page_mention').eq('from_id', pageId).eq('to_type', 'page');
      mentionIds.current = new Set((data ?? []).map((r) => r.to_id as string));
    }
    const have = mentionIds.current;
    const add = [...want].filter((x) => !have.has(x)), del = [...have].filter((x) => !want.has(x));
    if (!add.length && !del.length) return;
    mentionIds.current = want;
    if (add.length) await supabase.from('entity_links').insert(add.map((to_id) => ({ from_type: 'page_mention', from_id: pageId, to_type: 'page', to_id })));
    if (del.length) await supabase.from('entity_links').delete().eq('from_type', 'page_mention').eq('from_id', pageId).eq('to_type', 'page').in('to_id', del);
    qc.invalidateQueries({ queryKey: ['links'] });
  }

  /** an empty free box is only a caret on the paper: it is not saved, and it goes when she writes nothing */
  function taslak(b: PageBlock) { return !!b.content.at && b.type === 'text' && !(b.content.text ?? '').trim() && !saved.current.has(b.id); }
  const flush = useCallback(async () => {
    window.clearTimeout(timer.current); timer.current = 0;
    const ids = [...dirty.current];
    if (ids.length) await persist(ids);
  }, [persist]);
  const flushRef = useRef(flush); flushRef.current = flush;
  const schedule = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(flush, 600); }, [flush]);

  useEffect(() => {
    const unload = () => {
      const rows = [...dirty.current].map((id) => listRef.current.find((b) => b.id === id)).filter(Boolean) as PageBlock[];
      keepaliveUpsert('page_blocks', rows.filter((b) => !taslak(b)).map(toRow));
    };
    const vis = () => { if (document.visibilityState === 'hidden') void flush(); };
    window.addEventListener('pagehide', unload);
    window.addEventListener('beforeunload', unload);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('pagehide', unload); window.removeEventListener('beforeunload', unload); document.removeEventListener('visibilitychange', vis); void flush(); };
  }, [flush]);

  function change(id: string, patch: Partial<PageBlock>, immediate = false) {
    setList(listRef.current.map((b) => (b.id === id ? { ...b, ...patch, content: patch.content ?? b.content } : b)));
    dirty.current.add(id);
    if (immediate) void flush(); else schedule();
  }
  const patchContent = (id: string, c: Partial<PageBlock['content']>, immediate = true) => { const b = listRef.current.find((x) => x.id === id); if (b) change(id, { content: { ...b.content, ...c } }, immediate); };
  function posBetween(i: number) { const a = listRef.current[i]?.position ?? 0, b = listRef.current[i + 1]?.position; return b == null ? a + 1 : (a + b) / 2; }
  function insertAt(i: number, partial: Partial<PageBlock>, focus: number | 'end' | null = 0) {
    const pos = i < 0 ? (listRef.current[0]?.position ?? 1) - 1 : posBetween(i);
    const b: PageBlock = { id: uid(), page_id: pageId, type: 'text', content: {}, file_id: null, task_id: null, ref_page_id: null, position: pos, ...partial };
    const next = [...listRef.current, b].sort((x, y) => x.position - y.position);
    setList(next);
    dirty.current.add(b.id);
    if (focus !== null && isText(b.type)) focusReq.current = { id: b.id, at: focus };
    void flush();
    return b;
  }
  /** Bir satırda tek sütun kaldıysa satırı çöz. */
  function normalizeRows() {
    const byRow = new Map<string, PageBlock[]>();
    listRef.current.forEach((b) => { const r = b.content.row; if (r) byRow.set(r, [...(byRow.get(r) ?? []), b]); });
    byRow.forEach((bs) => {
      const cols = [...new Set(bs.map((b) => b.content.col ?? 0))].sort((a, b) => a - b);
      if (cols.length < 2) bs.forEach((b) => { const { row: _r, col: _c, ...rest } = b.content; void _r; void _c; change(b.id, { content: rest }); });
      else bs.forEach((b) => { const ci = cols.indexOf(b.content.col ?? 0); if (ci !== b.content.col) change(b.id, { content: { ...b.content, col: ci } }); });
    });
  }
  async function remove(...ids: string[]) {
    const hepsi = new Set(ids), before = ids.map((id) => saved.current.get(id)).filter(Boolean) as PageBlock[];
    ids.forEach((id) => { gone.current.add(id); dirty.current.delete(id); saved.current.delete(id); });
    setList(listRef.current.filter((b) => !hepsi.has(b.id)));
    normalizeRows(); if (!before.length) return;
    const { error } = await supabase.from('page_blocks').delete().in('id', before.map((b) => b.id));
    if (error) toast.fail(error); else { bellek([], ids); onOps?.(before.map((b) => ({ before: b, after: null }))); void syncMentions(); }
  }
  /** deleted with a button: one touch brings it back */
  const sil = (...ids: string[]) => { setActive(null); setBlokM(null); void remove(...ids).then(() => { if (geri) toast.ok('Deleted', () => geri.step('undo')); }); };
  const applyVersion = useCallback(async (id: string, v: PageBlock | null) => {
    if (!v) { gone.current.add(id); dirty.current.delete(id); saved.current.delete(id); setList(listRef.current.filter((b) => b.id !== id)); bellek([], [id]); await supabase.from('page_blocks').delete().eq('id', id); return; }
    gone.current.delete(id);
    setList([...listRef.current.filter((b) => b.id !== id), v].sort((a, b) => a.position - b.position));
    saved.current.set(id, v); dirty.current.delete(id); bellek([v]);
    await supabase.from('page_blocks').upsert(toRow(v), { onConflict: 'id' });
  }, [setList]); // eslint-disable-line react-hooks/exhaustive-deps
  apiRef.set(pageId, { flush, applyVersion, sesKaldir });

  useLayoutEffect(() => {
    const r = focusReq.current as (typeof focusReq.current & { miss?: number }); if (!r) return;
    const el = inputs.current.get(r.id);
    // Hedef bu turda yoksa en fazla 2 tur bekle; geç uygulanan istek imleci yazılan metnin başına atmasın.
    if (!el) { r.miss = (r.miss ?? 0) + 1; if (r.miss > 2) focusReq.current = null; return; }
    focusReq.current = null; if (r.yoksa && document.activeElement === el.el) return;
    el.focus();
    el.caret(r.at, r.end);
  });

  /** the next block (of words) in the same place: among the lines, or in the same free box */
  const komsu = (i: number, d: 1 | -1, yazi?: boolean) => { const l = listRef.current, k = kutuNo(l[i]); for (let j = i + d; j >= 0 && j < l.length; j += d) if (kutuNo(l[j]) === k && (!yazi || isText(l[j].type))) return j; return -1; };
  const textIdx = (i: number, d: 1 | -1) => komsu(i, d, true);

  const fb = list.find((b) => b.id === focused);
  const slashQ = fb && isText(fb.type) ? /^\/([\p{L}\d .]*)$/u.exec(fb.content.text ?? '')?.[1] ?? null : null;
  const slashItems = useMemo(() => (slashQ == null ? [] : ara(BLOCK_MENU, slashQ)), [slashQ]);
  useEffect(() => setSlashSel(0), [slashQ]);

  const mentionItems = useMemo(() => {
    if (!mention) return [];
    const n = mention.q.toLocaleLowerCase('en');
    return pages.filter((p) => p.id !== pageId && !p.journal_day && p.title.toLocaleLowerCase('en').includes(n)).slice(0, 8);
  }, [mention, pages, pageId]);
  useEffect(() => setMentionSel(0), [mention?.q]);
  async function pickMention(target: PageLite | 'new') {
    if (!mention) return;
    const b = listRef.current.find((x) => x.id === mention.id); if (!b) return;
    let pg: PageLite;
    if (target === 'new') {
      const title = mention.q.trim() || 'Untitled page';
      const { data, error } = await supabase.from('pages').insert({ title, icon: '📄', project_id: projectId, parent_id: null, position: Math.floor(Date.now() / 1000) }).select().single();
      if (error) { toast.fail(error); return; }
      pg = data as PageLite; qc.invalidateQueries({ queryKey: ['pages'] });
    } else pg = target;
    const text = b.content.text ?? '';
    const token = `[[page:${pg.id}|${pg.title.replace(/[\]|]/g, '')}]] `;
    change(b.id, { content: { ...b.content, text: text.slice(0, mention.start) + token + text.slice(mention.end) } }, true);
    focusReq.current = { id: b.id, at: mention.start + token.length };
    setMention(null);
  }

  function choose(type: BlockType, id: string) {
    setBlokM(null);
    // a recording stands above the empty line it was asked from
    if ((type as string) === 'ses') { const i = listRef.current.findIndex((b) => b.id === id), c = listRef.current[i]; if (c && /^\//.test(c.content.text ?? '')) change(id, { content: { ...c.content, text: '' } }, true); const bos = c?.type === 'text' && !(listRef.current[i]?.content.text ?? '').trim(); sesAc(bos ? i - 1 : i); return; }
    if (type === 'image' || type === 'file' || type === 'task' || type === 'page') { setPicker({ type, id }); return; }
    const i = listRef.current.findIndex((b) => b.id === id);
    const cur = listRef.current[i];
    const keep = { indent: cur?.content.indent, ...yeriniAl(cur) };
    if ((type as string) === 'subpage') {
      void (async () => {
        const { data, error } = await supabase.from('pages').insert({ title: 'Untitled page', icon: '📄', project_id: projectId, parent_id: pageId, position: Math.floor(Date.now() / 1000) }).select().single();
        if (error) { toast.fail(error); return; }
        change(id, { type: 'page', ref_page_id: data.id, content: { ...keep, title: '📄 Untitled page' } }, true);
        await flush(); setOpenAfter(data.id); qc.invalidateQueries({ queryKey: ['pages'] });
      })();
      return;
    }
    if (type === 'divider') { change(id, { type: 'divider', content: { ...keep } }, true); insertAt(i, { type: 'text', content: yeriniAl(cur) }); return; }
    if (type === 'link' || type === 'embed') { change(id, { type, content: { ...keep } }, true); return; }
    const extra = extraSlash(type);
    if (extra) { change(id, { type, content: { ...keep, ...extra } }, true); return; }
    change(id, { type, content: { ...keep, text: '', ...(type === 'todo' ? { checked: false } : {}) } }, true);
    focusReq.current = { id, at: 0 };
  }
  /** Araç çubuğundan dönüştür: metin korunur. */
  function transform(id: string, type: BlockType) {
    const b = listRef.current.find((x) => x.id === id); if (!b) return;
    if (isText(type) && isText(b.type)) { change(id, { type, content: { ...b.content, ...(type === 'todo' && b.content.checked == null ? { checked: false } : {}) } }, true); if (focused === id) focusReq.current = { id, at: fmtSt.hasSel ? 0 : 'end', ...(fmtSt.hasSel ? { end: (b.content.text ?? '').length } : {}), yoksa: true }; return; }
    choose(type, id);
  }
  const sesHedef = (i: number) => ({ k: 'sayfa' as const, page_id: pageId, pos: i < 0 ? (listRef.current[0]?.position ?? 2) - 1 : posBetween(i) });
  function sesAc(i: number) { const h = sesHedef(i); void kayitAc(() => h); }
  /** the player goes; a recording of her own goes to the trash with it. Undo brings both back. */
  async function sesKaldir(b: PageBlock, f: FileRec) {
    const bizim = kendiSesi(f), dosya = (at: string | null) => (bizim ? supabase.from('files').update({ deleted_at: at }).eq('id', f.id).then(({ error }) => { if (error) toast.fail(error); void qc.invalidateQueries({ queryKey: ['files'] }); }) : null);
    const yenile = () => void qc.invalidateQueries({ queryKey: ['blocks', pageId] });
    await applyVersion(b.id, null); yenile(); await dosya(new Date().toISOString()); toast.ok('Recording deleted', () => void (async () => { await dosya(null); await applyVersion(b.id, b); yenile(); })());
  }
  function chooseInsert(type: BlockType, at: number) {
    if ((type as string) === 'ses') { sesAc(at); return; }
    const b = insertAt(at, { type: isText(type) ? type : 'text', content: { ...(type === 'todo' ? { text: '', checked: false } : {}), ...yeriniAl(listRef.current[at]) } }, isText(type) ? 0 : null);
    if (!isText(type)) choose(type, b.id);
  }
  function preset(p: Preset, at: number) {
    const row = uid();
    const add = (k: number, partial: Partial<PageBlock>, col: number) => insertAt(at + k, { ...partial, content: { ...(partial.content ?? {}), row, col } }, null);
    if (p === 'cols2' || p === 'cols3') { const n = p === 'cols2' ? 2 : 3; const first = add(0, { type: 'text' }, 0); for (let k = 1; k < n; k++) add(k, { type: 'text' }, k); focusReq.current = { id: first.id, at: 0 }; return; }
    if (p === 'imgtext') { add(0, { type: 'image' }, 0); const t = add(1, { type: 'text' }, 1); focusReq.current = { id: t.id, at: 0 }; return; }
    if (p === 'gallery') { for (let k = 0; k < 3; k++) add(k, { type: 'image' }, k); return; }
    for (let k = 0; k < 3; k++) add(k, { type: 'callout', content: { text: '' } }, k);
  }

  function onTextChange(b: PageBlock, text: string, before = text) {
    const m = /\[\[([^\]\n[]{0,40})$/.exec(before);
    const ms = m ? text.lastIndexOf(m[0]) : -1;
    setMention(m && ms >= 0 ? { id: b.id, start: ms, end: ms + m[0].length, q: m[1] } : null);
    if (b.type === 'text') {
      if (text === '---' || text === '***') { const i = listRef.current.findIndex((x) => x.id === b.id); change(b.id, { type: 'divider', content: yeriniAl(b) }, true); insertAt(i, { type: 'text', content: yeriniAl(b) }); return; }
      for (const [re, type, extra] of MD) {
        if (re.test(text) && !re.test(b.content.text ?? '')) { change(b.id, { type, content: { ...b.content, ...extra, text: text.replace(re, '') } }); focusReq.current = { id: b.id, at: 0 }; return; }
      }
    }
    const dm = /(^|\s)@([^@\n]{2,32})$/.exec(before);
    const pd = dm ? parseDateText(dm[2]) : null;
    const ds = dm ? text.lastIndexOf('@' + dm[2]) : -1;
    setDateSug(pd && dm && ds >= 0 ? { id: b.id, start: ds, end: ds + dm[2].length + 1, p: pd } : null);
    change(b.id, { content: { ...b.content, text } });
  }

  /** Biçim: seçili metne (yoksa imlecin olduğu yere) uygulanır; zengin alan üzerinde tarayıcı komutlarıyla. */
  function fmt(f: Fmt2 | Fmt) {
    const id = focused ?? lastFocus.current; if (!id) return;
    const ed = inputs.current.get(id); const b = listRef.current.find((x) => x.id === id);
    if (!ed || !b || !ed.rich) return;
    if (document.activeElement !== ed.el) {
      const ws = window.getSelection(); const rg = ws && ws.rangeCount && ed.el.contains(ws.anchorNode) ? ws.getRangeAt(0).cloneRange() : null;
      ed.focus(); if (rg && ws) { ws.removeAllRanges(); ws.addRange(rg); }
    }
    const cmd = (c: string, v?: string, css = false) => { document.execCommand('styleWithCSS', false, css ? 'true' : 'false'); document.execCommand(c, false, v); };
    if (f === 'b') cmd('bold'); else if (f === 'i') cmd('italic'); else if (f === 'u') cmd('underline'); else if (f === 's') cmd('strikeThrough');
    else if (f === 'code') toggleCode(ed.el);
    else if (f === 'unlink') cmd('unlink');
    else if (f === 'link') { setBaglanti((n) => n + 1); return; }
    else if (f === 'mention' || f === 'page') { const t = (window.getSelection()?.toString() ?? '').replace(/[\]\n[]/g, ''); document.execCommand('insertText', false, '[[' + t); return; }
    else if (typeof f === 'object' && 'link' in f) cmd('createLink', f.link);
    else if (typeof f === 'object' && 'color' in f) cmd('foreColor', f.color || COLOR_RESET, true);
    else if (typeof f === 'object' && 'hl' in f) { if (f.hl) setPrefs({ lastHl: f.hl }); if (!cmdOk('hiliteColor')) cmd('backColor', f.hl || 'transparent', true); else cmd('hiliteColor', f.hl || 'transparent', true); }
    ed.normalize();
    readFmt();
  }
  const cmdOk = (c: string) => { try { return document.queryCommandSupported(c); } catch { return false; } };
  /** Araç çubuğundaki etkin durum (kalın mı, seçim var mı…). */
  function readFmt() {
    const sel = window.getSelection();
    const node = sel?.anchorNode ? (sel.anchorNode.nodeType === 1 ? sel.anchorNode as HTMLElement : sel.anchorNode.parentElement) : null;
    const q = (c: string) => { try { return document.queryCommandState(c); } catch { return false; } };
    setFmtSt({ b: q('bold'), i: q('italic'), u: q('underline'), s: q('strikeThrough'), code: !!node?.closest('code'), link: !!node?.closest('a'), hasSel: !!sel && !sel.isCollapsed && !basili.current });
  }
  // the bubble waits until the mouse is let go, so it is never in the way of the hand that is choosing
  const basili = useRef(false);
  useEffect(() => { const b = (e: PointerEvent) => { if (e.pointerType !== 'touch' && (e.target as HTMLElement).closest?.('.rich')) basili.current = true; }, s = () => { if (!basili.current) return; basili.current = false; setTimeout(() => { if ((document.activeElement as HTMLElement | null)?.classList.contains('rich')) readFmt(); }, 0); }; addEventListener('pointerdown', b, true); addEventListener('pointerup', s, true); addEventListener('pointercancel', s, true); return () => { removeEventListener('pointerdown', b, true); removeEventListener('pointerup', s, true); removeEventListener('pointercancel', s, true); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = () => { const a = document.activeElement as HTMLElement | null; if (a?.classList.contains('rich')) readFmt(); };
    document.addEventListener('selectionchange', h);
    return () => document.removeEventListener('selectionchange', h);
  });

  function indent(id: string, d: 1 | -1) { const b = listRef.current.find((x) => x.id === id); if (b) patchContent(id, { indent: Math.max(0, Math.min(4, (b.content.indent ?? 0) + d)) }); }
  /** one line up or down, together with what is folded under it */
  function move(id: string, d: 1 | -1) {
    const l = listRef.current, aile = ailesi(l, id); if (!aile.length) return;
    const j = komsu(l.indexOf(d < 0 ? aile[0] : aile[aile.length - 1]), d); if (j < 0) return;
    yerineKoy(aile, { id: l[j].id, pos: d < 0 ? 'before' : 'after' });
    if (isText(aile[0].type)) focusReq.current = { id, at: 'end' };
  }
  const yersiz = (b: PageBlock) => { const { row: _r, col: _c, at: _a, ...rest } = b.content; void _r; void _c; void _a; return rest; };
  /** puts blocks before or after another one: they take the column or the box of the place where they land */
  function yerineKoy(bs: PageBlock[], h: NonNullable<Hedefi>) {
    const icinde = new Set(bs.map((b) => b.id)), l = listRef.current.filter((b) => !icinde.has(b.id)), i0 = l.findIndex((b) => b.id === h.id), to = l[i0]; if (!to) return; const i = h.pos === 'after' && to.content.collapsed ? l.indexOf(ailesi(l, to.id).at(-1)!) : i0; // never between a folded list and what it hides
    const a = h.pos === 'before' ? l[i - 1]?.position ?? to.position - 1 : l[i].position, z = h.pos === 'before' ? to.position : l[i + 1]?.position ?? l[i].position + 1, y = h.dis ? {} as ReturnType<typeof yeriniAl> : yeriniAl(to);
    bs.forEach((b, n) => change(b.id, { position: a + ((z - a) * (n + 1)) / (bs.length + 1), content: { ...yersiz(b), ...(y.row ? { row: y.row, col: y.col } : {}), ...(y.at ? { at: y.at } : {}) } }));
    setList([...listRef.current].sort((x, y2) => x.position - y2.position)); normalizeRows(); void flush();
  }
  /** lays blocks freely on the page; x, y and w are in thousandths of its width */
  function serbestKoy(bs: PageBlock[], x: number, y: number, w?: number) {
    const genis = w ?? (isText(bs[0].type) ? undefined : 460), at = damga({ k: uid(), x: Math.round(x), y: Math.round(y), ...(genis ? { w: Math.round(genis) } : {}) }, bs);
    bs.forEach((b) => change(b.id, { content: { ...yersiz(b), at } })); normalizeRows(); void flush(); return at.k;
  }
  /** out of the lines, right where it stands */
  function serbestYap(id: string) {
    const el = document.getElementById(`blk-${id}`), o = olcu(); if (!el || !o) return;
    serbestKoy(ailesi(listRef.current, id), 0, Math.max(0, (el.getBoundingClientRect().top - o.r.top) / o.k / o.iu)); play('drop');
  }
  /** all lines of the free box this block lies in, or the block alone */
  const kutusu = (id: string) => { const l = listRef.current, k = kutuNo(l.find((b) => b.id === id)); return k ? l.filter((b) => kutuNo(b) === k) : ailesi(l, id); };
  /** a free box goes back among the lines, after the line that stands above it */
  function geriKoy(id: string) {
    const l = listRef.current, bs = kutusu(id), el = document.getElementById(`blk-${id}`)?.closest('.srb'), { akis } = ayir(l); if (!el) return; const y = el.getBoundingClientRect().top; play('drop');
    const once = [...akis].reverse().find((b) => { const e = document.getElementById(`blk-${b.id}`); return !!e && e.getBoundingClientRect().top < y; });
    if (once ?? akis[0]) yerineKoy(bs, once ? { id: once.id, pos: 'after' } : { id: akis[0].id, pos: 'before' }); else { bs.forEach((b) => change(b.id, { content: yersiz(b) })); void flush(); }
  }
  function columns(id: string) {
    const l = listRef.current, i = l.findIndex((x) => x.id === id), b = l[i]; if (!b || b.content.at) return;
    if (!b.content.row) { const row = uid(); patchContent(id, { row, col: 0 }); insertAt(i, { type: 'text', content: { row, col: 1 } }); return; }
    const mates = l.filter((x) => x.content.row === b.content.row);
    const cols = new Set(mates.map((x) => x.content.col ?? 0));
    if (cols.size >= 4) { toast.ok('Up to 4 columns'); return; }
    const last = l.indexOf(mates[mates.length - 1]);
    insertAt(last, { type: 'text', content: { row: b.content.row, col: Math.max(...cols) + 1 } });
  }
  function duplicate(id: string) {
    const i = listRef.current.findIndex((x) => x.id === id), b = listRef.current[i]; if (!b) return;
    // a free box is copied whole and lies just under itself
    if (b.content.at) { const at = { ...b.content.at, k: uid(), x: b.content.at.x + 20, y: b.content.at.y + 40 }; kutusu(id).forEach((x) => insertAt(listRef.current.length - 1, { type: x.type, content: { ...structuredClone(x.content), at }, file_id: x.file_id, task_id: x.task_id, ref_page_id: x.ref_page_id }, null)); return; }
    insertAt(i, { type: b.type, content: structuredClone(b.content), file_id: b.file_id, task_id: b.task_id, ref_page_id: b.ref_page_id }, null);
  }

  function onKey(e: RKE<HTMLElement>, b: PageBlock, i: number) {
    const ed = inputs.current.get(b.id); if (!ed) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (mention && mention.id === b.id) {
      const total = mentionItems.length + 1;
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionSel((x) => Math.min(x + 1, total - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMentionSel((x) => Math.max(x - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); void pickMention(mentionItems[mentionSel] ?? 'new'); return; }
      if (e.key === 'Escape') { e.preventDefault(); setMention(null); return; }
    }
    if (dateSug && dateSug.id === b.id) {
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); void acceptDate(); return; }
      if (e.key === 'Escape') { e.preventDefault(); setDateSug(null); return; }
    }
    if (slashItems.length && b.id === focused) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSlashSel((x) => Math.min(x + 1, slashItems.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSlashSel((x) => Math.max(x - 1, 0)); return; }
      if (e.key === 'Enter') { e.preventDefault(); choose(slashItems[slashSel][0], b.id); return; }
      if (e.key === 'Escape') { e.preventDefault(); change(b.id, { content: { ...b.content, text: '' } }); return; }
    }
    // ⌘A once: this block; twice: the whole page
    if (mod && k === 'a' && !e.altKey && !e.shiftKey && !ed.before() && !ed.after()) { e.preventDefault(); getSelection()?.removeAllRanges(); ed.el.blur(); setSelecting(true); setPicked(new Set(listRef.current.map((x) => x.id))); return; }
    // Blok türü kısayolları: ⌘⌥0…9
    if (mod && e.altKey && SHORTCUT_TYPES[e.code?.replace('Digit', '') ?? '']) { e.preventDefault(); transform(b.id, SHORTCUT_TYPES[e.code.replace('Digit', '')]); return; }
    if (b.type === 'code') {
      if (e.key === 'Tab') { e.preventDefault(); const [a, z] = ed.split(); change(b.id, { content: { ...b.content, text: a + '  ' + z } }); focusReq.current = { id: b.id, at: a.length + 2 }; return; }
      if (e.key === 'Enter' && mod) { e.preventDefault(); insertAt(i, { type: 'text', content: { indent: b.content.indent, ...yeriniAl(b) } }, 0); return; }
      if (e.key === 'Enter') return;
    }
    if (b.type === 'toggle' && e.key === 'Enter' && mod) { e.preventDefault(); patchContent(b.id, { collapsed: !b.content.collapsed }); return; }
    if (e.key === 'Tab') { e.preventDefault(); indent(b.id, e.shiftKey ? -1 : 1); return; }
    if (ed.rich && mod && !e.altKey) {
      if (k === 'b') { e.preventDefault(); fmt('b'); return; }
      if (k === 'i') { e.preventDefault(); fmt('i'); return; }
      if (k === 'u') { e.preventDefault(); fmt('u'); return; }
      if (k === 'e') { e.preventDefault(); fmt('code'); return; }
      if (k === 's' && e.shiftKey) { e.preventDefault(); fmt('s'); return; }
      if (k === 'h' && e.shiftKey) { e.preventDefault(); fmt({ hl: prefs.lastHl || '#FFF2A8' }); return; }
      if (k === 'k') { e.preventDefault(); e.stopPropagation(); if (!ed.collapsed()) fmt('link'); return; }
    }
    if (mod && e.shiftKey && e.key === 'ArrowUp') { e.preventDefault(); move(b.id, -1); return; }
    if (mod && e.shiftKey && e.key === 'ArrowDown') { e.preventDefault(); move(b.id, 1); return; }
    const text = ed.text();
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (['bullet', 'numbered', 'todo', 'quote', 'callout', 'toggle'].includes(b.type) && !text) { change(b.id, { type: 'text' }, true); return; }
      const [before, after] = ed.split();
      if (b.type === 'toggle') {
        if (before !== text) change(b.id, { content: { ...b.content, text: before } });
        if (b.content.collapsed) { let j = i; while (j + 1 < listRef.current.length && (listRef.current[j + 1].content.indent ?? 0) > (b.content.indent ?? 0)) j++; insertAt(j, { type: 'text', content: { text: after, indent: b.content.indent, ...yeriniAl(b) } }, 0); }
        else insertAt(i, { type: 'text', content: { text: after, indent: Math.min(4, (b.content.indent ?? 0) + 1), ...yeriniAl(b) } }, 0);
        return;
      }
      if (before !== text) change(b.id, { content: { ...b.content, text: before } });
      const nextType: BlockType = ['bullet', 'numbered', 'todo'].includes(b.type) ? b.type : 'text';
      insertAt(i, { type: nextType, content: { text: after, indent: b.content.indent, ...yeriniAl(b), ...(nextType === 'todo' ? { checked: false } : {}) } }, 0);
      return;
    }
    if (e.key === 'Backspace' && ed.atStart()) {
      if ((b.content.indent ?? 0) > 0) { e.preventDefault(); indent(b.id, -1); return; }
      if (b.type !== 'text') { e.preventDefault(); change(b.id, { type: 'text' }, true); return; }
      const ust = listRef.current[komsu(i, -1)]; if (ust?.type === 'divider') { e.preventDefault(); void remove(ust.id); focusReq.current = { id: b.id, at: 0 }; return; }
      const p = textIdx(i, -1);
      if (!text) { e.preventDefault(); if (p >= 0) focusReq.current = { id: listRef.current[p].id, at: 'end' }; void remove(b.id); return; }
      if (p >= 0 && p === komsu(i, -1) && listRef.current[p].type !== 'code') {
        e.preventDefault();
        const prev = listRef.current[p], pt = prev.content.text ?? '';
        change(prev.id, { content: { ...prev.content, text: pt + text } }, true);
        focusReq.current = { id: prev.id, at: pt.length };
        void remove(b.id);
      }
      return;
    }
    if (e.key === 'ArrowUp' && !e.shiftKey && !ed.before().includes('\n')) { const p = textIdx(i, -1); if (p >= 0) { e.preventDefault(); focusReq.current = { id: listRef.current[p].id, at: 'end' }; setFocused(listRef.current[p].id); } return; }
    if (e.key === 'ArrowDown' && !e.shiftKey && !ed.after().includes('\n')) { const n = textIdx(i, 1); if (n >= 0) { e.preventDefault(); focusReq.current = { id: listRef.current[n].id, at: 0 }; setFocused(listRef.current[n].id); } }
  }

  // ── Akıllı yapıştırma ──
  async function onPaste(e: RCE<HTMLElement>, b: PageBlock, i: number) {
    const cd = e.clipboardData;
    const img = Array.from(cd.files).find((f) => f.type.startsWith('image/'));
    if (img) {
      e.preventDefault();
      try {
        const { rec } = await uploadFile(img);
        if (projectId) await addToGallery(rec.id, projectId);
        qc.invalidateQueries({ queryKey: ['files'] });
        if (!(b.content.text ?? '').trim() && b.type === 'text') change(b.id, { type: 'image', file_id: rec.id, content: { ...b.content, text: undefined } }, true);
        else insertAt(i, { type: 'image', file_id: rec.id, content: { ...yeriniAl(b) } }, null);
        toast.ok('Image added ✦');
      } catch (x) { toast.fail(x); }
      return;
    }
    const t = cd.getData('text/plain');
    if (/^https?:\/\/\S+$/.test(t.trim())) {
      e.preventDefault();
      const sel = window.getSelection();
      pasteRange.current = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      setPaste({ id: b.id, i, url: t.trim(), s: 0, e: 0 });
      return;
    }
    const lines = splitLines(t);
    if (lines.length > 1) {
      e.preventDefault();
      const empty = !(b.content.text ?? '').trim();
      let at = i;
      lines.forEach((l, k) => {
        const content = { text: l.text, ...(l.type === 'todo' ? { checked: !!l.checked } : {}), indent: b.content.indent, ...yeriniAl(b) };
        if (k === 0 && empty) { change(b.id, { type: l.type, content }, true); return; }
        insertAt(at, { type: l.type, content }, k === lines.length - 1 ? 'end' : null); at++;
      });
    }
  }
  function pasteAs(k: 'link' | 'card' | 'embed' | null) {
    const p = paste; setPaste(null); if (!p) return;
    const b = listRef.current.find((x) => x.id === p.id); if (!b) return;
    const host = (() => { try { return new URL(p.url).hostname.replace(/^www\./, ''); } catch { return p.url; } })();
    if (k === 'card' || k === 'embed') {
      const content = k === 'card' ? { url: p.url, title: host } : { url: p.url };
      if (!(b.content.text ?? '').trim() && b.type === 'text') change(b.id, { type: k === 'card' ? 'link' : 'embed', content: { ...content, ...yeriniAl(b) } }, true);
      else insertAt(p.i, { type: k === 'card' ? 'link' : 'embed', content: { ...content, ...yeriniAl(b) } }, null);
      return;
    }
    const ed = inputs.current.get(b.id); if (!ed) return;
    ed.focus();
    const sel = window.getSelection();
    if (pasteRange.current && sel) { sel.removeAllRanges(); sel.addRange(pasteRange.current); }
    if (k === 'link') document.execCommand('insertHTML', false, `<a href="${p.url.replace(/"/g, '%22')}">${host.replace(/</g, '')}</a>\u200B`);
    else document.execCommand('insertText', false, p.url);
  }

  // ── places: every free box, and the lines that flow round them ──
  function olcu() { const el = kag.current; if (!el?.offsetWidth) return null; const r = el.getBoundingClientRect(); return { el, r, W: el.offsetWidth, k: r.width / el.offsetWidth || 1, iu: el.offsetWidth / BIRIM }; }
  /** `araya`: the box in the hand is about to go between lines, so nothing makes way for it */
  function yerles(araya = false) {
    const o = olcu(); if (!o) return; const { el, W, k, iu } = o, cocuk = [...el.children] as HTMLElement[], srb = cocuk.filter((c) => c.dataset.k), akis = cocuk.filter((c) => c.dataset.akis);
    if (!srb.length) { if (duzen.current.length) { akis.forEach((e) => { e.style.marginTop = e.style.width = ''; }); el.style.minHeight = ''; duzen.current = []; } return; }
    const yer = new Map(ayir(listRef.current).kutular.map(([no, bs]) => [no, gor(bs[0].content.at!, W)])), at = (e: HTMLElement): ReturnType<typeof gor<NonNullable<PageBlock['content']['at']>>> => (canli.current?.k === e.dataset.k ? { ...canli.current! } : yer.get(e.dataset.k!) ?? { k: '', x: 0, y: 0 });
    srb.forEach((e) => { const { w } = at(e); e.style.width = w ? `${Math.min(W, Math.max(110, w * iu))}px` : 'max-content'; e.style.maxWidth = `${w ? W : Math.max(Math.min(W, 300), W * 0.6)}px`; });
    const serbest = srb.filter((e) => !at(e).dar), darlar = srb.filter((e) => at(e).dar).sort((a, b) => at(a).y - at(b).y || at(a).x - at(b).x);
    const l = yerlestir(serbest.map((e) => { const r = e.getBoundingClientRect(), a = at(e); return { k: e.dataset.k!, x: a.x * iu, y: a.y * iu, w: r.width / k, h: r.height / k }; }).filter((b) => !araya || b.k !== canli.current?.k), W, canli.current?.k); duzen.current = l;
    serbest.forEach((e) => { const b = l.find((q) => q.k === e.dataset.k) ?? { x: at(e).x * iu, y: at(e).y * iu }; e.style.left = `${b.x}px`; e.style.top = `${b.y}px`; });
    akis.forEach((e) => { e.style.marginTop = e.style.width = ''; });
    // the lines from top to bottom; on a narrow paper each box stands under the line it was laid beside
    const sira: HTMLElement[] = [], kalan = new Set(darlar), kat = (id: string) => darlar.forEach((e) => { if (kalan.has(e) && (at(e).s ?? '') === id) { kalan.delete(e); sira.push(e); } }); kat('');
    for (const e of akis) { sira.push(e); [e, ...e.querySelectorAll('.block-row')].forEach((q) => q.id && kat(q.id.slice(4))); } kalan.forEach((e) => sira.push(e));
    let alt = -2; akit(sira.length, W, l, (i, w) => { const e = sira[i]; if (!e.dataset.k) { const s = w >= W ? '' : `${w}px`; if (e.style.width !== s) e.style.width = s; } return e.getBoundingClientRect().height / k; }).forEach((s, i) => {
      const e = sira[i]; if (e.dataset.k) { const w = e.getBoundingClientRect().width / k, b = { k: e.dataset.k, x: Math.max(0, Math.min(at(e).x * iu, W - w)), y: s.y, w, h: s.h }; e.style.left = `${b.x}px`; e.style.top = `${b.y}px`; duzen.current.push(b); return; }
      const m = s.y - alt - 2; if (m > 0.5) e.style.marginTop = `${m}px`; alt = s.y + s.h;
    });
    el.style.minHeight = duzen.current.length ? `${Math.ceil(Math.max(...duzen.current.map((b) => b.y + b.h)) + 20)}px` : '';
  }
  const yerR = useRef(yerles), gozcu = useRef<{ ro: ResizeObserver; var: Set<Element> } | null>(null); yerR.current = yerles;
  useLayoutEffect(() => {
    if (drag == null) yerles(); if (!kag.current) return;
    if (!gozcu.current) { let f = 0; gozcu.current = { var: new Set(), ro: new ResizeObserver(() => { f ||= requestAnimationFrame(() => { f = 0; if (!canli.current) yerR.current(); }); }) }; }
    const g = gozcu.current; for (const e of [kag.current, ...kag.current.children]) if (!g.var.has(e)) { g.var.add(e); g.ro.observe(e); }
  });
  useEffect(() => () => { gozcu.current?.ro.disconnect(); gozcu.current = null; }, []);
  /** a place is kept together with the width of the paper and the line it stands beside */
  function damga(at: NonNullable<PageBlock['content']['at']>, /** lines that are just leaving */ giden: PageBlock[] = []) {
    const o = olcu(); if (!o) return at; let s = ''; for (const e of o.el.querySelectorAll<HTMLElement>(':scope > [data-akis]')) { if ((e.getBoundingClientRect().top - o.r.top) / o.k > at.y * o.iu + 12) break; const id = (e.id || e.querySelector('.block-row')?.id || '').slice(4); if (id && !giden.some((b) => b.id === id)) s = id; }
    const { p: _p, s: _s, ...yer } = at; void _p; void _s; return { ...yer, p: Math.round(o.W), ...(s ? { s } : {}) };
  }
  /** the place of a box as it is seen now, whatever paper it was laid on */
  function simdi(no: string) { const o = olcu(), a = listRef.current.find((b) => kutuNo(b) === no)!.content.at!, d = duzen.current.find((q) => q.k === no); if (!o || !d) return a; const { w } = gor(a, o.W); return { k: no, x: Math.round(d.x / o.iu), y: Math.round(d.y / o.iu), ...(w ? { w: Math.round(w) } : {}) }; }
  /** boxes that had to make way keep the place they were pushed to */
  function itilenler(once: Kutu[], no: string) {
    const o = olcu(); if (!o) return; for (const b of duzen.current) { const e = once.find((q) => q.k === b.k); if (b.k === no || !e || Math.hypot(b.x - e.x, b.y - e.y) < 1.5) continue; const bs = listRef.current.filter((x) => kutuNo(x) === b.k); if (!bs.length || gor(bs[0].content.at!, o.W).dar) continue; const at = damga(simdi(b.k)); bs.forEach((x) => change(x.id, { content: { ...x.content, at } })); }
  }
  /** between which lines? In another free box, in a column, or at the page's left edge among its lines; anywhere else the block lies freely */
  function araBul(px: number, py: number, gx: number, no: string, elde: Set<string>, once: Kutu[]): (NonNullable<Hedefi> & { y: number; x: number; w: number }) | null {
    const o = olcu(); if (!o) return null; const lx = (px - o.r.left) / o.k, ly = (py - o.r.top) / o.k;
    const q = once.find((b) => b.k !== no && lx > b.x + 4 && lx < b.x + b.w - 4 && ly > b.y + 4 && ly < b.y + b.h - 4), kutu = q && isText(listRef.current.find((b) => kutuNo(b) === q.k)!.type) ? o.el.querySelector(`.srb[data-k="${q.k}"]`) : null;
    const kol = kutu ? null : [...o.el.querySelectorAll('.blk-col')].find((c) => { const r = c.getBoundingClientRect(); return px > r.left && px < r.right && py > r.top && py < r.bottom; });
    if (!kutu && !kol && gx > 34) return null;
    const l = ([...(kutu ?? kol ?? o.el).querySelectorAll<HTMLElement>(kutu || kol ? '.block-row' : ':scope > [data-akis]')]).filter((e) => !elde.has(e.id.slice(4))); if (!l.length) return null;
    const rs = l.map((e) => e.getBoundingClientRect()); let i = rs.findIndex((r) => py < r.top + r.height / 2); const pos = i < 0 ? 'after' : 'before'; if (i < 0) i = l.length - 1;
    if (!kutu && !kol && pos === 'after' && py > rs[i].bottom + 34 * o.k) return null;
    const satir = [...l[i].querySelectorAll('.block-row')], e = l[i].matches('.block-row') ? l[i] : satir[pos === 'before' ? 0 : satir.length - 1]; if (!e) return null;
    return { id: e.id.slice(4), pos, dis: !l[i].matches('.block-row'), y: ((pos === 'before' ? rs[i].top : rs[i].bottom) - o.r.top) / o.k, x: (rs[i].left - o.r.left) / o.k, w: rs[i].width / o.k };
  }
  const elde2 = useRef(false);
  useEffect(() => { const el = kag.current; if (!el) return; const f = (e: TouchEvent) => { if (elde2.current && e.cancelable) e.preventDefault(); }; el.addEventListener('touchmove', f, { passive: false }); return () => el.removeEventListener('touchmove', f); });
  /** she takes a block (its handle, or its whole body in moving mode: there a finger rests a moment first, a quick swipe still scrolls the page) */
  function tut(e: RPE<HTMLElement>, id: string) {
    const o0 = olcu(), b0 = listRef.current.find((x) => x.id === id), satir = document.getElementById(`blk-${id}`); if (e.button > 0 || selecting || !o0 || !b0 || !satir) return;
    const no = kutuNo(b0), kutu = no ? satir.closest<HTMLElement>('.srb') : null, r0 = (kutu ?? satir).getBoundingClientRect(), dx = (e.clientX - r0.left) / o0.k, dy = (e.clientY - r0.top) / o0.k, x0 = e.clientX, y0 = e.clientY, pid = e.pointerId;
    const en0 = b0.content.at && gor(b0.content.at, o0.W).w, aile = kutusu(id), elde = new Set(aile.map((b) => b.id)), once = duzen.current.map((b) => ({ ...b })); let sc: HTMLElement | null = o0.el; while (sc && !(sc.scrollHeight > sc.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
    const parmak = e.pointerType === 'touch' && !(e.target as HTMLElement).closest('.tut'), bekle = parmak ? setTimeout(() => { if (!on) basla(); }, 190) : 0; let x = x0, y = y0, on = false, raf = 0, gx = 0, gy = 0, h: ReturnType<typeof araBul> = null; const g = golge.current!, c = cizgi.current!;
    const basla = () => {
      on = true; elde2.current = true; void flush(); /* what was typed so far is a step of its own for undo */ setDrag(no ? `k:${no}` : id); play('open'); document.documentElement.classList.add('surukle'); (document.activeElement as HTMLElement | null)?.blur?.(); getSelection()?.removeAllRanges();
      if (!kutu) { g.replaceChildren(...aile.map((b) => document.getElementById(`blk-${b.id}`)).filter(Boolean).map((n) => { const k = n!.cloneNode(true) as HTMLElement; k.removeAttribute('id'); k.querySelectorAll('[id]').forEach((q) => q.removeAttribute('id')); return k; })); g.style.width = isText(b0.type) ? 'max-content' : `${Math.min(460 * o0.iu, satir.offsetWidth)}px`; g.style.maxWidth = `${Math.max(Math.min(o0.W, 300), o0.W * 0.6)}px`; g.hidden = false; }
      raf = requestAnimationFrame(adim);
    };
    const adim = () => { raf = requestAnimationFrame(adim); hesap(); };
    const hesap = () => {
      const o = olcu(); if (!o) return;
      if (sc) { const s = sc.getBoundingClientRect(), u = s.top + 60 - y, a = y - (s.bottom - 60); if (u > 0) sc.scrollTop -= Math.min(16, u / 4); else if (a > 0) sc.scrollTop += Math.min(16, a / 4); }
      const w = (kutu ?? g).offsetWidth; gx = Math.max(0, Math.min(o.W - w, (x - o.r.left) / o.k - dx)); gy = Math.max(0, (y - o.r.top) / o.k - dy);
      // a gentle pull to the edges of the other boxes, so things stand in line by themselves
      for (const q of once) if (q.k !== no) { if (Math.abs(q.x - gx) < 7) gx = q.x; if (Math.abs(q.y - gy) < 7) gy = q.y; }
      if (kutu) { canli.current = { k: no, x: gx / o.iu, y: gy / o.iu, w: en0 }; yerles(true); }
      h = araBul(x, y, gx, no, elde, once); if (kutu && !h) yerles();
      if (!kutu) { g.style.left = `${gx}px`; g.style.top = `${gy}px`; }
      c.hidden = !h; if (h) { c.style.left = `${h.x}px`; c.style.top = `${h.y}px`; c.style.width = `${h.w}px`; } hot(160);
    };
    const mv = (v: PointerEvent) => { if (v.pointerId !== pid) return; x = v.clientX; y = v.clientY; if (!on && Math.hypot(x - x0, y - y0) > (parmak ? 9 : 5) && (!parmak || Math.abs(x - x0) > Math.abs(y - y0) * 1.4)) basla(); if (on) v.preventDefault(); };
    const bitir = (koy: boolean) => {
      clearTimeout(bekle); elde2.current = false; removeEventListener('pointermove', mv); removeEventListener('pointerup', birak); removeEventListener('pointercancel', iptal); removeEventListener('keydown', tus, true); if (!on) return;
      cancelAnimationFrame(raf); if (koy) hesap(); /* the place where she lets go, even if she was quicker than the screen */ surdu.current = performance.now(); document.documentElement.classList.remove('surukle'); g.hidden = true; g.replaceChildren(); c.hidden = true; const o = olcu();
      flushSync(() => {
        setDrag(null); if (!koy || !o) return;
        if (h) { canli.current = null; yerineKoy(aile, h); return; }
        const at = damga({ k: no || uid(), x: Math.round(gx / o.iu), y: Math.round(gy / o.iu), ...(no ? (en0 ? { w: Math.round(en0) } : {}) : isText(b0.type) ? {} : { w: Math.round(Math.min(460, satir.offsetWidth / o.iu)) }) }, aile);
        aile.forEach((b) => change(b.id, { content: { ...yersiz(b), at } })); normalizeRows(); canli.current = at;
      });
      if (koy && canli.current) { const son = canli.current.k; yerles(); itilenler(once, son); } canli.current = null; yerR.current(); if (koy) { void flush(); play('drop'); } hot(400);
    };
    const birak = (v: PointerEvent) => { if (v.pointerId === pid) bitir(true); }, iptal = (v: PointerEvent) => { if (v.pointerId === pid) bitir(false); }, tus = (v: KeyboardEvent) => { if (v.key === 'Escape') { v.preventDefault(); v.stopPropagation(); bitir(false); } };
    addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', birak); addEventListener('pointercancel', iptal); addEventListener('keydown', tus, true);
  }
  /** the round dot in the corner of a free box: how wide it is. Two touches: as wide as its words */
  function boyla(e: RPE<HTMLElement>, no: string) {
    const o0 = olcu(), a = listRef.current.find((b) => kutuNo(b) === no)?.content.at, el = e.currentTarget.closest<HTMLElement>('.srb'); if (e.button > 0 || !o0 || !a || !el) return; e.preventDefault(); e.stopPropagation();
    const r0 = el.getBoundingClientRect(), kay = r0.right - e.clientX, once = duzen.current.map((b) => ({ ...b })), pid = e.pointerId, yer = once.find((b) => b.k === no) ?? { x: a.x * o0.iu, y: a.y * o0.iu }; let w = 0, raf = 0; document.documentElement.classList.add('surukle');
    const mv = (v: PointerEvent) => { if (v.pointerId !== pid) return; v.preventDefault(); w = Math.max(110, Math.min(o0.W - yer.x, (v.clientX + kay - r0.left) / o0.k)); raf ||= requestAnimationFrame(() => { raf = 0; canli.current = { k: no, x: yer.x / o0.iu, y: yer.y / o0.iu, w: w / o0.iu }; yerles(); hot(160); }); };
    const son = (v: PointerEvent) => { if (v.pointerId !== pid) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', son); removeEventListener('pointercancel', son); cancelAnimationFrame(raf); document.documentElement.classList.remove('surukle'); if (w) { canli.current = { k: no, x: yer.x / o0.iu, y: yer.y / o0.iu, w: w / o0.iu }; yerles(); itilenler(once, no); canli.current = null; kutuEn(no, Math.round(w / o0.iu)); } };
    addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', son); addEventListener('pointercancel', son);
  }
  function kutuEn(no: string, w?: number) { const { w: _w, ...yer } = simdi(no); void _w; const at = damga(w ? { ...yer, w } : yer); listRef.current.filter((b) => kutuNo(b) === no).forEach((b) => change(b.id, { content: { ...b.content, at } })); void flush(); }

  // ── the paper: a touch on an empty place writes right there ──
  const odakti = useRef<string | null>(null), basti = useRef({ x: 0, y: 0, secili: false });
  /** the mouse pulled from one line into another, or over the empty paper: every line it touches is chosen, ready to be copied, coloured or moved */
  function sur(e: RPE<HTMLElement>) {
    const t = e.target as HTMLElement; basti.current = { x: e.clientX, y: e.clientY, secili: yeniKapandi() || (!!getSelection() && !getSelection()!.isCollapsed) };
    if (tasi || selecting || e.button || e.pointerType === 'touch' || t.closest('button, a, input, select, textarea, iframe, video, audio')) return;
    const ilk = t.closest('.block-row'), x0 = e.clientX, y0 = e.clientY, pid = e.pointerId, c = kag.current!; let l = new Set<string>(), on = false;
    const mv = (v: PointerEvent) => {
      if (v.pointerId !== pid) return; const L = Math.min(x0, v.clientX), R = Math.max(x0, v.clientX), T = Math.min(y0, v.clientY), A = Math.max(y0, v.clientY); if (Math.hypot(R - L, A - T) < 8) return;
      const degen = [...c.querySelectorAll<HTMLElement>('.block-row')].filter((q) => { const r = (q.querySelector('.rich') ?? q).getBoundingClientRect(); return r.left < R && r.right > L && r.top < A - 3 && r.bottom > T + 3; });
      if (!on && !degen.some((q) => q !== ilk)) return; on = true; v.preventDefault(); getSelection()?.removeAllRanges(); (document.activeElement as HTMLElement | null)?.blur?.();
      const y = new Set(degen.map((q) => q.id.slice(4))); if (ilk) y.add(ilk.id.slice(4)); if (y.size !== l.size || [...y].some((q) => !l.has(q))) { l = y; setPicked(y); }
    };
    const son = (v: PointerEvent) => { if (v.pointerId !== pid) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', son); removeEventListener('pointercancel', son); if (!on) return; getSelection()?.removeAllRanges(); surdu.current = performance.now(); const dolu = [...l].filter((id) => { const b = listRef.current.find((q) => q.id === id); return !!b && (!isText(b.type) || !!(b.content.text ?? '').trim()); }); setPicked(new Set(dolu)); if (dolu.length) setSelecting(true); };
    addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', son); addEventListener('pointercancel', son);
  }
  /** the words of lines, as any other app can read them */
  function yaziyla(ids: Iterable<string>) {
    const s = new Set(ids); return listRef.current.filter((b) => s.has(b.id)).map((b) => `${'  '.repeat(b.content.indent ?? 0)}${b.type === 'bullet' ? '• ' : b.type === 'numbered' ? `${nums.get(b.id) ?? 1}. ` : b.type === 'todo' ? (b.content.checked ? '☑ ' : '☐ ') : ''}${isText(b.type) ? (b.type === 'code' ? b.content.text ?? '' : plainWords(b.content.text ?? '')) : b.content.url ?? b.content.title ?? b.content.caption ?? ''}`).filter((x) => x.trim()).join('\n');
  }
  const kopyala = (ids: Iterable<string>) => { const t = yaziyla(ids); if (!t) return; void navigator.clipboard.writeText(t).then(() => toast.ok('Copied'), (x) => toast.fail(x)); };
  const secimBitti = () => { setSelecting(false); setPicked(new Set()); };
  function kagitTik(e: RME<HTMLElement>) {
    const t = e.target as HTMLElement, o = olcu(); if (selecting && !t.closest('.block-row, .srb, button') && performance.now() - surdu.current > 400) { secimBitti(); return; }
    // words that were being chosen, or a touch that only lets them go: no new text
    if (basti.current.secili || Math.hypot(e.clientX - basti.current.x, e.clientY - basti.current.y) > 6) return;
    if (!kagit || tasi || selecting || !o || yeniKapandi() || performance.now() - surdu.current < 400 || t.closest('button, a, input, select, textarea, iframe, video, .srb')) return;
    const satir = t.closest<HTMLElement>('.block-row');
    if (satir) { // far beside a short line: a new text there. Near its words, or in the line she is writing: that line
      const b = listRef.current.find((q) => q.id === satir.id.slice(4)), yazi = satir.querySelector('.rich'); if (!b || !yazi || !(b.content.text ?? '').trim() || odakti.current === b.id) return;
      const r = document.createRange(); r.selectNodeContents(yazi); const s = [...r.getClientRects()].filter((q) => e.clientY > q.top - 6 && e.clientY < q.bottom + 6); if (!s.length || e.clientX < Math.max(...s.map((q) => q.right)) + 150) return;
    } else if (odakti.current && matchMedia('(pointer: coarse)').matches) return; // on the phone the first touch beside a text only puts the keyboard away
    const x = (e.clientX - o.r.left) / o.k, y = (e.clientY - o.r.top) / o.k, { akis } = ayir(listRef.current), son = akis[akis.length - 1], el = son && document.getElementById(`blk-${son.id}`), alt = el ? (el.getBoundingClientRect().bottom - o.r.top) / o.k : 0;
    if (!satir && y < alt + 56 && x < Math.max(200, o.W * 0.4)) { devam(); return; }
    flushSync(() => { insertAt(listRef.current.length - 1, { type: 'text', content: { text: '', at: damga({ k: uid(), x: Math.round(Math.max(0, x - TUTAMAC) / o.iu), y: Math.round(Math.max(0, y - 20) / o.iu) }) } }, 0); });
  }
  /** writes on under the last line */
  function devam() {
    const { akis } = ayir(listRef.current), son = akis[akis.length - 1]; flushSync(() => { if (son?.type === 'text' && !(son.content.text ?? '')) { focusReq.current = { id: son.id, at: 0 }; setFocused(son.id); setListS([...listRef.current]); } else insertAt(son ? listRef.current.indexOf(son) : -1, { type: 'text' }); });
  }
  /** a free text left empty was only a touch: it goes, whatever kind of line it was made */
  const bosMu = (l: PageBlock[]) => l.every((x) => isText(x.type) && !(x.content.text ?? '').trim());
  useEffect(() => {
    if (focused || selecting || drag || !kagit) return; let t = 0;
    const bak = () => { if (document.querySelector('.acilir, .dialog, .dinler')) { t = window.setTimeout(bak, 700); return; } const git = ayir(listRef.current).kutular.filter(([, l]) => bosMu(l) && !l.some((x) => inputs.current.get(x.id)?.el === document.activeElement)).flatMap(([, l]) => l.map((x) => x.id)); if (git.length) void remove(...git); };
    t = window.setTimeout(bak, 600); return () => clearTimeout(t);
  }, [focused, selecting, drag, kagit, list]); // eslint-disable-line react-hooks/exhaustive-deps
  function bosKutu(id: string) {
    const b = listRef.current.find((x) => x.id === id); if (!b?.content.at || document.querySelector('.acilir, .dialog, .dinler')) return; const l = kutusu(id);
    if (bosMu(l) && !l.some((x) => inputs.current.get(x.id)?.el === document.activeElement)) void remove(...l.map((x) => x.id));
  }
  // choosing several: Delete deletes them, Escape ends it
  useEffect(() => {
    if (!selecting) return; const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest?.('input:not([type=checkbox]), textarea, select, [contenteditable="true"]')) return; if (e.key === 'Escape') { setSelecting(false); setPicked(new Set()); } if ((e.key === 'Backspace' || e.key === 'Delete') && picked.size) { e.preventDefault(); sil(...picked); setSelecting(false); setPicked(new Set()); } };
    const kop = (e: ClipboardEvent) => { if (!picked.size || (e.target as HTMLElement).closest?.('input:not([type=checkbox]), textarea, [contenteditable="true"]')) return; const t = yaziyla(picked); if (!t) return; e.preventDefault(); e.clipboardData?.setData('text/plain', t); toast.ok('Copied'); if (e.type === 'cut') { sil(...picked); secimBitti(); } };
    addEventListener('keydown', f); document.addEventListener('copy', kop); document.addEventListener('cut', kop); return () => { removeEventListener('keydown', f); document.removeEventListener('copy', kop); document.removeEventListener('cut', kop); };
  });

  const titleOf = useCallback((id: string) => pages.find((p) => p.id === id)?.title, [pages]);
  const { akis, kutular } = ayir(list);
  const nums = new Map<string, number>(); for (const l of [akis, ...kutular.map((k) => k[1])]) { let n = 0; for (const b of l) { n = b.type === 'numbered' ? n + 1 : 0; nums.set(b.id, n); } }
  const idx = new Map(list.map((b, i) => [b.id, i]));
  const togglePick = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const bulk = {
    remove: () => { sil(...picked); setPicked(new Set()); setSelecting(false); },
    duplicate: () => { [...picked].forEach((id) => duplicate(id)); setPicked(new Set()); },
    transform: (t: BlockType) => { picked.forEach((id) => transform(id, t)); },
    bg: (c: string) => { picked.forEach((id) => patchContent(id, { bg: c || undefined }, false)); },
    moveTo: async (target: string) => {
      await flush();
      const rows = listRef.current.filter((b) => picked.has(b.id));
      const { data } = await supabase.from('page_blocks').select('position').eq('page_id', target).order('position', { ascending: false }).limit(1);
      let pos = (data?.[0]?.position ?? 0) + 1;
      for (const b of rows) {
        const { error } = await supabase.from('page_blocks').update({ page_id: target, position: pos++, content: yersiz(b) }).eq('id', b.id);
        if (error) { toast.fail(error); return; }
        gone.current.add(b.id); saved.current.delete(b.id); dirty.current.delete(b.id);
      }
      setList(listRef.current.filter((b) => !picked.has(b.id))); normalizeRows(); setPicked(new Set());
      qc.invalidateQueries({ queryKey: ['blocks', target] });
      toast.ok(`${rows.length} block${rows.length === 1 ? '' : 's'} moved to “${pages.find((p) => p.id === target)?.title ?? 'page'}”`);
    },
    syncCopy: () => {
      const id = [...picked][0]; if (!id) return;
      try { localStorage.setItem('su:synced', id); } catch { /* yok */ }
      toast.ok('Copied. Type “/Synced block” in any page to paste a live copy');
      setSelecting(false); setPicked(new Set());
    },
  };

  const imlec = () => { const s = getSelection(); if (s?.rangeCount) { const r = s.getRangeAt(0).getClientRects()[0]; if (r) return r; } return (focused && inputs.current.get(focused)?.el.getBoundingClientRect()) || null; };
  const satir = (b: PageBlock, kutuda = false) => {
    const i = idx.get(b.id)!;
    return (
      <div key={b.id} id={`blk-${b.id}`} data-akis={kutuda || b.content.row ? undefined : 1} className={`block-row${kutuda ? ' kutuda' : ''}${drag === b.id ? ' dragging' : ''}${picked.has(b.id) ? ' picked' : ''}${focused === b.id || active === b.id ? ' yazan' : ''}`}
        onClickCapture={(e) => { if (selecting) { e.preventDefault(); e.stopPropagation(); if (performance.now() - surdu.current > 400) togglePick(b.id); } }}>
        {selecting ? <input type="checkbox" className="blk-check" checked={picked.has(b.id)} readOnly aria-label={L('Choose')} /> : !kutuda && tutamac(b.id)}
        <div className="block-body" style={{ paddingLeft: (b.content.indent ?? 0) * 24 || undefined, background: b.content.bg || undefined, color: b.content.color || undefined }} data-bg={b.content.bg ? '1' : undefined} onClick={() => { if (!isText(b.type)) setActive(b.id); }}>
          {isText(b.type)
            ? <TextBlock b={b} n={nums.get(b.id) ?? 0} onOpenPage={onOpenPage} L={L}
                register={(el) => { if (el) inputs.current.set(b.id, el); else if (inputs.current.get(b.id)?.el && !inputs.current.get(b.id)!.el.isConnected) inputs.current.delete(b.id); }}
                onChange={(t, before) => onTextChange(b, t, before)} onKeyDown={(e) => onKey(e, b, i)} titleOf={titleOf} onPaste={(e) => onPaste(e, b, i)}
                onFocus={() => { setFocused(b.id); lastFocus.current = b.id; setActive(null); }} onBlur={() => { void flush(); setTimeout(() => { if (document.activeElement === inputs.current.get(b.id)?.el) return; setFocused((f) => (f === b.id ? null : f)); setMention((m) => (m?.id === b.id ? null : m)); bosKutu(b.id); }, 180); }}
                onCheck={(c) => change(b.id, { content: { ...b.content, checked: c } }, true)} onToggle={() => patchContent(b.id, { collapsed: !b.content.collapsed })} />
            : <MediaBlock b={b} onSesSil={(f) => void sesKaldir(b, f)} liveTitle={b.ref_page_id ? (() => { const pg = pages.find((x) => x.id === b.ref_page_id); return pg ? `${pg.icon ?? '📄'} ${pg.title || 'Untitled'}` : undefined; })() : undefined} projectId={projectId} onChange={(patch) => change(b.id, patch, true)} onOpenPage={onOpenPage} onPick={() => setPicker({ type: b.type === 'file' ? 'file' : 'image', id: b.id })} pageId={pageId}
                insertBlocks={(bs) => { let at = i; bs.forEach((x) => { insertAt(at, { type: x.type, content: { text: x.text, ...(x.type === 'todo' ? { checked: !!x.checked } : {}), ...yeriniAl(b) } }, null); at++; }); }} />}
        </div>
      </div>
    );
  };
  /** one handle: pulled it carries the block, touched it opens the block's menu */
  const tutamac = (id: string) => (
    <button type="button" className="tut" aria-label={L('Pull to move, touch for more')} title={L('Pull to move, touch for more')} aria-haspopup="menu" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => tut(e, id)}
      onClick={(e) => { if (performance.now() - surdu.current > 400) setBlokM(blokM?.id === id ? null : { id, el: e.currentTarget }); }}
      onKeyDown={(e) => { const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key], b = list.find((x) => x.id === id); if (!d || !b) return; e.preventDefault(); if (b.content.at) { const o = simdi(b.content.at.k), at = damga({ ...o, x: Math.max(0, o.x + d[0] * 16), y: Math.max(0, o.y + d[1] * 16) }); kutusu(id).forEach((x) => change(x.id, { content: { ...x.content, at } })); } else if (d[1]) move(id, d[1] as 1 | -1); }}><GripVertical size={17} /></button>
  );

  const hidden = new Set<string>();
  for (const l of [akis, ...kutular.map((k) => k[1])]) { let lvl: number | null = null; for (const b of l) { const ind = b.content.indent ?? 0; if (lvl !== null && ind > lvl && !b.content.row) { hidden.add(b.id); continue; } lvl = b.type === 'toggle' && b.content.collapsed ? ind : null; } }
  const segs: PageBlock[][] = [];
  for (const b of akis) { const last = segs[segs.length - 1]; if (b.content.row && last && last[0].content.row === b.content.row) last.push(b); else segs.push([b]); }

  const tid = focused ?? active ?? lastFocus.current, tb = tid ? list.find((x) => x.id === tid) : undefined, at = tb ? list.indexOf(tb) : akis.length ? list.indexOf(akis[akis.length - 1]) : list.length - 1;
  const st: BarState = { ...fmtSt, type: tb?.type ?? null, isText: !!tb && isText(tb.type) && tb.type !== 'code', hasSel: fmtSt.hasSel && !!focused, free: !!tb?.content.at, canFree: !!tb && !tb.content.row };
  const son = akis[akis.length - 1], bos = !q.isLoading && !list.length;
  const bar = selecting ? (
    <div className="eb eb-cok" role="toolbar" aria-label="Chosen blocks">{!kagit && <GlassLayer />}
      <b>{`${picked.size} chosen`}</b>
      <button type="button" className="eb-btn" disabled={!picked.size} aria-label="Copy" title="Copy (⌘C)" onClick={() => kopyala(picked)}><ClipboardCopy size={18} /><span>Copy</span></button>
      <button type="button" className="eb-btn" disabled={!picked.size} aria-label="Colours" title="Colours" aria-expanded={!!cokR} onMouseDown={birakma} onClick={(e) => setCokR(cokR ? null : e.currentTarget)}><Palette size={18} /></button>
      {cokR && <Acilir yer={cokR} onClose={() => setCokR(null)} label="Colours" en={352}><div className="ac-ic"><Renkler sec={false} onText={(c) => { setCokR(null); picked.forEach((id) => patchContent(id, { color: c || undefined }, false)); }} onBg={(c) => { setCokR(null); bulk.bg(c); }} /></div></Acilir>}
      {([[Heading1, 'Title', () => bulk.transform('h1')], [Heading2, 'Heading', () => bulk.transform('h2')], [Type, 'Text', () => bulk.transform('text')], [CheckSquare, 'Checklist', () => bulk.transform('todo')], [List, 'Bulleted list', () => bulk.transform('bullet')], [Copy, 'Duplicate', bulk.duplicate], [Trash2, 'Delete', bulk.remove]] as [typeof Type, string, () => void][]).map(([I, l, f]) => <button key={l} type="button" className="eb-btn" disabled={!picked.size} aria-label={l} title={l} onClick={f}><I size={18} /></button>)}
      <button type="button" className="eb-btn" disabled={picked.size !== 1} aria-label="Copy as a synced block" title="Copy as a synced block" onClick={bulk.syncCopy}><RefreshCw size={18} /></button>
      <label className="eb-btn eb-tasi" title="Move to another page"><FolderInput size={18} /><select value="" disabled={!picked.size} aria-label="Move to another page" onChange={(e) => { if (e.target.value) void bulk.moveTo(e.target.value); }}><option value="">Move to…</option>{pages.filter((p) => p.id !== pageId && !p.journal_day).map((p) => <option key={p.id} value={p.id}>{p.icon ?? '📄'} {p.title || 'Untitled'}</option>)}</select></label>
      <span className="eb-sp" /><button type="button" className="eb-btn eb-bit" onClick={secimBitti}><Check size={18} /><span>Done</span></button>
    </div>
  ) : (
    <EditorBar st={st} menu={BLOCK_MENU} prefs={prefs} setPrefs={setPrefs} sayfa={!kagit} a={{
      type: (t) => { if (tb) transform(tb.id, t); else chooseInsert(t, at); }, fmt, blockColor: (c) => tb && patchContent(tb.id, { color: c || undefined }), blockBg: (c) => tb && patchContent(tb.id, { bg: c || undefined }),
      insert: (t) => { if (tb && tb.type === 'text' && !(tb.content.text ?? '').trim()) choose(t, tb.id); else chooseInsert(t, at); }, preset: (p) => preset(p, tb?.content.at && son ? list.indexOf(son) : at),
      ...(geri && !kagit ? { undo: () => geri.step('undo'), redo: () => geri.step('redo'), canUndo: geri.canUndo, canRedo: geri.canRedo } : {}), select: () => { setSelecting(true); setPicked(new Set()); },
      indent: (d) => tb && indent(tb.id, d), move: (d) => tb && move(tb.id, d), duplicate: () => tb && duplicate(tb.id), remove: () => tb && sil(tb.id), columns: () => tb && columns(tb.id), free: () => tb && serbestYap(tb.id), back: () => tb && geriKoy(tb.id),
    }} />
  );
  return (
    <>
      {cubuk === undefined ? bar : cubuk && createPortal(bar, cubuk)}
      <div className={`blocks${selecting ? ' selecting' : ''}${kagit ? ' kagitta' : ''} ed-f-${prefs.font ?? 'yok'} ed-s-${prefs.size ?? 'm'} ed-sp-${prefs.spacing ?? 'cozy'}${prefs.width === 'comfort' ? ' ed-w-comfort' : ''}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('.block-body')) setActive(null); }}>
        <YoldakiSesler f={(h) => h.k === 'sayfa' && h.page_id === pageId} />
        <div className={`kag${tasi ? ' tasi' : ''}`} ref={kag} onPointerDownCapture={(e) => { odakti.current = focused; sur(e); if (!tasi) return; const el = (e.target as HTMLElement).closest('.srb')?.querySelector('.block-row') ?? (e.target as HTMLElement).closest('.block-row'); if (el && !(e.target as HTMLElement).closest('.boy, .tut')) { e.preventDefault(); tut(e, el.id.slice(4)); } }} onClick={kagitTik}>
          {segs.map((seg) => {
            if (!seg[0].content.row) return seg.filter((b) => !hidden.has(b.id)).map((b) => satir(b));
            const cols = [...new Set(seg.map((b) => b.content.col ?? 0))].sort((a, b) => a - b);
            return <div key={'row-' + seg[0].content.row} data-akis={1} className="blk-cols" style={{ ['--n' as string]: cols.length }}>{cols.map((c) => <div key={c} className="blk-col">{seg.filter((b) => (b.content.col ?? 0) === c).map((b) => satir(b))}</div>)}</div>;
          })}
          {!q.isLoading && !selecting && !tasi && (kagit ? bos : !son || son.type !== 'text' || !!(son.content.text ?? '').trim()) && <button type="button" className="devam" data-akis={1} onClick={devam}>{L(kagit ? 'What’s on your mind today…' : 'Write here…')}</button>}
          {kutular.map(([k, bs]) => (
            <div key={k} data-k={k} className={`srb${drag === `k:${k}` ? ' elde' : ''}${bs.some((b) => b.id === focused || b.id === active || b.id === blokM?.id) ? ' yazan' : ''}${bosMu(bs) ? ' bos' : ''}`}>
              {!selecting && tutamac(bs[0].id)}
              <div className="srb-ic">{bs.filter((b) => !hidden.has(b.id)).map((b) => satir(b, true))}</div>
              {!selecting && <button type="button" className="boy" aria-label={L('Pull to make it wider or narrower')} title={L('Pull to make it wider or narrower')} onPointerDown={(e) => boyla(e, k)} onDoubleClick={() => kutuEn(k)} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 30 : e.key === 'ArrowLeft' ? -30 : 0, o = olcu(), el = e.currentTarget.closest<HTMLElement>('.srb'); if (d && o && el) { e.preventDefault(); kutuEn(k, Math.max(120, Math.min(BIRIM, Math.round(el.offsetWidth / o.iu) + d))); } }}><MoveHorizontal size={15} /></button>}
            </div>
          ))}
          <div className="birak" ref={cizgi} hidden aria-hidden="true" />
          <div className="golge" ref={golge} hidden aria-hidden="true" />
        </div>
      </div>
      {focused && fmtSt.hasSel && !mention && fb?.type !== 'code' && <FormatBubble onFmt={fmt} tur={fb?.type ?? 'text'} onTur={(t) => fb && transform(fb.id, t)} onKopya={() => { const t = getSelection()?.toString(); if (t) void navigator.clipboard.writeText(t).then(() => toast.ok('Copied'), (x) => toast.fail(x)); }} link={baglanti} onLinkDone={() => setBaglanti(0)} />}
      {paste && <Acilir yer={document.getElementById(`blk-${paste.id}`)} onClose={() => pasteAs(null)} label="Paste link as" en={330}><PasteChoice url={paste.url} onPick={pasteAs} /></Acilir>}
      {slashItems.length > 0 && <Acilir yer={imlec} label="Blocks" en={270}><div className="ac-ic" role="listbox">{slashItems.map(([t, l, I], k) => <button type="button" key={t} role="option" aria-selected={k === slashSel} ref={k === slashSel ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined} className="ac-s" onClick={() => choose(t, fb!.id)}><I size={17} /><span>{l}</span></button>)}</div></Acilir>}
      {mention && <Acilir yer={imlec} onClose={() => setMention(null)} label="Link to page" en={290}><div className="ac-ic" role="listbox"><b className="ac-b">Link to page</b>
        {mentionItems.map((p, k) => <button type="button" key={p.id} role="option" aria-selected={k === mentionSel} className="ac-s" onClick={() => void pickMention(p)}><FileText size={17} /><span className="no-i18n">{p.icon} {p.title}</span></button>)}
        <button type="button" role="option" aria-selected={mentionSel === mentionItems.length} className="ac-s" onClick={() => void pickMention('new')}><Plus size={17} /><span>New page</span>{mention.q.trim() && <i className="no-i18n">{mention.q.trim()}</i>}</button></div></Acilir>}
      {dateSug && <Acilir yer={imlec} onClose={() => setDateSug(null)} label="Date & reminder" en={270}><div className="ac-ic"><b className="ac-b">Date & reminder</b><button type="button" aria-selected className="ac-s" onClick={() => void acceptDate()}><CalendarClock size={17} /><span>{dateSug.p.label}</span><kbd>Enter</kbd></button></div></Acilir>}
      {blokM && (() => {
        const b = list.find((x) => x.id === blokM.id); if (!b) return null; const bs = kutusu(b.id), yazi = isText(b.type), i = list.indexOf(bs[bs.length - 1]), kapat = () => setBlokM(null);
        const mi = (I: typeof Type, l: string, f: () => void) => <button key={l} type="button" className="ac-s" onClick={() => { kapat(); f(); }}><I size={17} /><span>{l}</span></button>;
        return <Acilir yer={blokM.el} onClose={kapat} label="This block" en={blokM.ek ? 440 : 300}>{blokM.ek ? <InsertMenu menu={BLOCK_MENU} onPick={(t) => { kapat(); chooseInsert(t, i); }} onPreset={b.content.at ? undefined : (p) => { kapat(); preset(p, i); }} /> : <div className="ac-ic">
          {yazi && <div className="ac-d">{BLOCK_MENU.filter((m) => isText(m[0]) && m[0] !== 'code').map(([t, l, I]) => <button key={t} type="button" className={`eb-btn${b.type === t ? ' on' : ''}`} aria-label={l} title={l} aria-pressed={b.type === t} onClick={() => { kapat(); (b.content.at ? bs : [b]).forEach((x) => transform(x.id, t)); }}><I size={18} /></button>)}</div>}
          {mi(b.content.at ? CornerUpLeft : Move, b.content.at ? 'Put back among the lines' : 'Lay it freely on the page', () => (b.content.at ? geriKoy(b.id) : serbestYap(b.id)))}
          <button type="button" className="ac-s" onClick={() => setBlokM({ ...blokM, ek: true })}><Plus size={17} /><span>Add something below</span></button>
          {!b.content.at && <>{mi(ArrowUp, 'Move up', () => move(b.id, -1))}{mi(ArrowDown, 'Move down', () => move(b.id, 1))}{mi(Columns2, 'Add a column beside', () => columns(b.id))}</>}
          {yazi && mi(ClipboardCopy, 'Copy text', () => kopyala(bs.map((x) => x.id)))}{mi(Copy, 'Duplicate', () => duplicate(b.id))}{mi(Trash2, 'Delete', () => sil(...bs.map((x) => x.id)))}
          {yazi && <Renkler sec={false} onText={(c) => { kapat(); bs.forEach((x) => patchContent(x.id, { color: c || undefined }, false)); }} onBg={(c) => { kapat(); bs.forEach((x) => patchContent(x.id, { bg: c || undefined }, false)); }} />}
        </div>}</Acilir>;
      })()}
      {picker && <Picker projectId={projectId} type={picker.type} pageId={pageId} pages={pages} onClose={() => setPicker(null)}
        onPick={(extra) => { const b = listRef.current.find((x) => x.id === picker.id); if (b) change(picker.id, { type: picker.type, ...extra, content: { ...(extra.content ?? {}), indent: b.content.indent, ...yeriniAl(b), ...(b.content.at && !b.content.at.w ? { at: { ...b.content.at, w: 460 } } : {}) } }, true); setPicker(null); }} />}
    </>
  );
}

// Sayfa düzeyinde erişim (geri al/yinele, geçmişten geri yükleme)
export const apiRef = new Map<string, { flush: () => Promise<void>; applyVersion: (id: string, v: PageBlock | null) => Promise<void>; sesKaldir: (b: PageBlock, f: FileRec) => Promise<void> }>();

/** Metin bloğu: yazarken biçimli (zengin) alan; kod blokları düz textarea. */
function TextBlock({ L, b, n, register, onChange, onKeyDown, onFocus, onBlur, onCheck, onOpenPage, titleOf, onPaste, onToggle }: {
  L: (s: string) => string; titleOf?: (id: string) => string | undefined; onToggle: () => void;
  b: PageBlock; n: number; register: (el: Ed | null) => void; onChange: (t: string, before: string) => void;
  onKeyDown: (e: RKE<HTMLElement>) => void; onFocus: () => void; onBlur: () => void; onCheck: (c: boolean) => void; onOpenPage: (id: string) => void;
  onPaste: (e: RCE<HTMLElement>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const text = b.content.text ?? '';
  useLayoutEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }, [text, b.type]);
  const cls = `block-text ${['h1', 'h2', 'h3'].includes(b.type) ? b.type : ''} ${b.type === 'todo' && b.content.checked ? 'checked' : ''}`;
  const ph = L(PLACEHOLDER[b.type] ?? 'Write something…');
  const field = b.type === 'code'
    ? <textarea ref={(el) => { ref.current = el; register(el ? areaEd(el) : null); }} rows={1} className={cls} value={text} placeholder={ph} aria-label="Code" spellCheck={false}
        onChange={(e) => onChange(e.target.value, e.target.value.slice(0, e.target.selectionStart))} onKeyDown={onKeyDown} onPaste={onPaste} onFocus={onFocus} onBlur={onBlur} />
    : <RichText ref={register} value={text} className={cls} placeholder={ph} label={ph} style={b.content.color ? { color: b.content.color } : undefined}
        titleOf={titleOf} onOpenPage={onOpenPage} onInput={onChange} onKeyDown={onKeyDown} onFocus={onFocus} onBlur={onBlur} onPaste={onPaste} />;
  switch (b.type) {
    case 'bullet': return <div className="li"><span className="li-mark">{['•', '◦', '▪', '•', '◦'][b.content.indent ?? 0]}</span>{field}</div>;
    case 'numbered': return <div className="li"><span className="li-mark">{n}.</span>{field}</div>;
    case 'todo': return <div className="li"><input id={`td-${b.id}`} type="checkbox" checked={!!b.content.checked} onChange={(e) => onCheck(e.target.checked)} className="td-check" aria-label="Done" />{field}</div>;
    case 'quote': return <div className="quote">{field}</div>;
    case 'callout': return <div className="callout"><span>✦</span>{field}</div>;
    case 'toggle': return <div className={`li tgl${b.content.collapsed ? ' closed' : ''}`}><button type="button" className="tgl-btn" aria-expanded={!b.content.collapsed} aria-label={b.content.collapsed ? 'Expand' : 'Collapse'} title={b.content.collapsed ? 'Expand (⌘↵)' : 'Collapse (⌘↵)'} onClick={onToggle}><ChevronRight size={15} /></button>{field}</div>;
    case 'code': return <div className="code-blk" spellCheck={false}>{field}<span className="code-hint">⌘↵ new block</span></div>;
    default: return field;
  }
}

function MediaBlock({ b, onSesSil, liveTitle, projectId, onChange, onOpenPage, onPick, pageId, insertBlocks }: { b: PageBlock; onSesSil: (f: FileRec) => void; liveTitle?: string; projectId: string | null; onChange: (patch: Partial<PageBlock>) => void; onOpenPage: (id: string) => void; onPick: () => void; pageId: string; insertBlocks: ExtraProps['insertBlocks'] }) {
  const tasks = useTasks();
  const files = useFiles();
  void projectId;
  switch (b.type) {
    case 'divider': return <hr className="divider" />;
    case 'link': return <LinkBlock b={b} onChange={onChange} />;
    case 'embed': return b.content.url ? <EmbedBlock url={b.content.url} /> : <EmbedForm onSave={(url) => onChange({ content: { ...b.content, url } })} />;
    case 'image': {
      if (!b.file_id) return <button type="button" className="img-empty" onClick={onPick}><ImagePlus size={20} /><span>Choose image</span></button>;
      const f = files.data?.find((x) => x.id === b.file_id);
      return f ? <figure className="img-block"><div><Thumb file={f} fit="contain" /></div><figcaption>{b.content.caption || f.title} <Zaman at={f.created_at} /></figcaption></figure> : <p className="small muted">{files.isLoading ? 'Loading…' : 'The image was removed.'}</p>;
    }
    case 'file': { const f = files.data?.find((x) => x.id === b.file_id); return f?.mime.startsWith('audio/') ? <DosyaCalar file={f} onSil={() => onSesSil(f)} /> : <FileBlock file={f} />; }
    case 'task': {
      const t = tasks.data?.find((x) => x.id === b.task_id);
      return t ? <TaskRow task={t} /> : <p className="small muted">The task was deleted.</p>;
    }
    case 'page': return b.ref_page_id ? <button type="button" className="page-link" onClick={() => onOpenPage(b.ref_page_id!)}><FileText size={14} />{liveTitle ?? b.content.title ?? 'Page'}</button> : null;
    default: return <ExtraBlock b={b} onChange={onChange} pageId={pageId} projectId={projectId} insertBlocks={insertBlocks} />;
  }
}

function EmbedForm({ onSave }: { onSave: (url: string) => void }) {
  const [u, setU] = useState('');
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); let v = u.trim(); if (!v) return; if (!/^https?:\/\//i.test(v)) v = 'https://' + v; try { new URL(v); onSave(v); } catch { /* geçersiz */ } }}>
      <input className="input" style={{ flex: '1 1 200px', width: 'auto' }} placeholder="Paste a YouTube, Vimeo, Spotify, Maps… link" value={u} onChange={(e) => setU(e.target.value)} autoFocus aria-label="Embed link" />
      <button className="btn btn-primary btn-sm"><Code2 size={13} />Embed</button>
    </form>
  );
}


function LinkBlock({ b, onChange }: { b: PageBlock; onChange: (patch: Partial<PageBlock>) => void }) {
  const [edit, setEdit] = useState(!b.content.url);
  const [url, setUrl] = useState(b.content.url ?? '');
  const [title, setTitle] = useState(b.content.title ?? '');
  if (edit) return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); let u = url.trim(); if (!u) return; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { new URL(u); } catch { return; } onChange({ content: { url: u, title: title.trim() || new URL(u).hostname } }); setEdit(false); }}>
      <input id={`lb-t-${b.id}`} className="input" style={{ flex: '1 1 140px', width: 'auto' }} placeholder="Name" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input id={`lb-u-${b.id}`} className="input" style={{ flex: '2 1 200px', width: 'auto' }} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} autoFocus />
      <button className="btn btn-primary btn-sm"><Plus size={13} />Add</button>
    </form>
  );
  return <a className="card link-card" href={b.content.url} target="_blank" rel="noopener noreferrer" onDoubleClick={(e) => { e.preventDefault(); setEdit(true); }}><Link2 size={16} /><div><b>{b.content.title}</b><div className="small muted">{b.content.url && new URL(b.content.url).hostname}</div></div></a>;
}

function FileBlock({ file }: { file?: FileRec }) {
  const u = useSignedUrl(file?.storage_path);
  if (!file) return <p className="small muted">File not found.</p>;
  return <a className="card link-card" href={u.data} target="_blank" rel="noopener noreferrer"><Paperclip size={16} /><b>{file.title}</b></a>;
}

function Picker({ projectId, type, pageId, pages, onClose, onPick }: { projectId: string | null; type: PickType; pageId: string; pages: PageLite[]; onClose: () => void; onPick: (extra: Partial<PageBlock>) => void }) {
  const gallery = useProjectGallery(projectId ?? '');
  const files = useFiles();
  const tasks = useTasks();
  const qc = useQueryClient();
  const toast = useToast();
  const { openTask } = useEditors();
  const [busy, setBusy] = useState(false);
  const all = projectId ? gallery.map((g) => g.file) : (files.data ?? []);
  const pool = type === 'image' ? all.filter((f) => f.mime.startsWith('image/') || f.mime.startsWith('video/')) : all;
  async function upload(input: File[] | FileRec[]) {
    if (!input.length) return; setBusy(true);
    try {
      const first = input[0]; const rec = first instanceof File ? (await uploadFile(first)).rec : first;
      if (projectId) await addToGallery(rec.id, projectId);
      qc.invalidateQueries({ queryKey: ['files'] }); onPick({ file_id: rec.id });
    } catch (x) { toast.fail(x); } finally { setBusy(false); }
  }
  const title = { image: 'Choose an image', file: 'Choose a file', task: 'Choose a task', page: 'Choose a page' }[type];
  return (
    <Dialog title={title} onClose={onClose} wide>
      {(type === 'image' || type === 'file') && (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <MediaSources id="pk-in" busy={busy} multiple={false} visualOnly={type === 'image'} accept={type === 'image' ? 'image/*,video/*' : undefined} onFiles={upload} onPicked={upload} />
            {projectId && <span className="small muted">The file you choose is also added to the project’s gallery.</span>}
          </div>
          {pool.length === 0 ? <p className="small muted">No suitable files yet.</p> : (
            <div className="pgal">{pool.slice(0, 120).map((f) => <figure key={f.id} className="pgal-item" onClick={() => onPick({ file_id: f.id })}><div className="pgal-img"><Thumb file={f} /></div><figcaption><span>{f.title}</span><Zaman at={f.created_at} /></figcaption></figure>)}</div>
          )}
        </>
      )}
      {type === 'task' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <button type="button" className="btn btn-glass btn-sm" style={{ justifySelf: 'start' }} onClick={() => { onClose(); openTask({ project_id: projectId }); }}><Plus size={13} />Create new task (then choose it here)</button>
          <div className="task-list" style={{ maxHeight: 400, overflowY: 'auto' }}>
            {(tasks.data ?? []).filter((t) => t.status !== 'cancelled').sort((a, b) => (a.project_id === projectId ? -1 : 0) - (b.project_id === projectId ? -1 : 0)).map((t) => (
              <button type="button" key={t.id} className="task-row" style={{ textAlign: 'left', border: '1px solid var(--glass-edge)' }} onClick={() => onPick({ task_id: t.id })}><div className="t"><b>{t.title}</b><div className="meta">{projectId && t.project_id === projectId ? 'This project' : 'Other project / general'}</div></div></button>
            ))}
          </div>
        </div>
      )}
      {type === 'page' && (
        <div className="task-list">{pages.filter((x) => x.id !== pageId && !x.journal_day).map((x) => <button type="button" key={x.id} className="task-row" style={{ textAlign: 'left', border: '1px solid var(--glass-edge)' }} onClick={() => onPick({ ref_page_id: x.id, content: { title: `${x.icon ?? ''} ${x.title}`.trim() } })}><b>{x.icon} {x.title}</b></button>)}</div>
      )}
    </Dialog>
  );
}
