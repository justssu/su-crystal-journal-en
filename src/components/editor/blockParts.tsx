// Parts of the editor: the bubble over chosen words, ready side-by-side layouts, what a pasted link becomes, embeds.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Baseline, Bold, Check, ChevronLeft, CheckSquare, ClipboardCopy, Code2, Columns2, Columns3, FileText, Heading1, Heading2, Heading3, Highlighter, Italic, LayoutGrid, List, Link2, PanelsTopLeft, Quote, Rows3, Strikethrough, Type, Underline, X, Image as ImageIcon } from 'lucide-react';
import { Acilir, birakma as hold } from '../Acilir';
import type { BlockType } from '../../lib/types';

export const TEXT_COLORS = ['', '#C21F78', '#9C3FD0', '#1C5FC9', '#0E8A84', '#2E8A4E', '#D2560E', '#8C6C80'];
export const BG_COLORS = ['', '#FFE3F1', '#EFE4FF', '#DFF0FF', '#D9F7F3', '#E3F8E6', '#FFF2C9', '#FFE4DA'];
export const HL_COLORS = ['#FFF2A8', '#FFD3EA', '#CDEBFF', '#D7F8E0', '#EAD9FF'];

export type Fmt = 'b' | 'i' | 'u' | 's' | 'code' | 'link' | 'mention' | 'page' | { color: string } | { hl: string } | { link: string };
/** The place of the chosen words on the screen. */
const secimYeri = () => { const s = getSelection(); if (!s?.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0).getBoundingClientRect(); return r.width || r.height ? r : null; };
const TURLER: [BlockType, string, typeof Bold][] = [['h1', 'Title', Heading1], ['h2', 'Heading', Heading2], ['h3', 'Small heading', Heading3], ['text', 'Text', Type], ['todo', 'Checklist', CheckSquare], ['bullet', 'Bulleted list', List], ['quote', 'Quote', Quote]];
/** a finger: the phone's own menu, its two grips and its keyboard stand round the words, so the tools lie as one quiet block right above the keyboard */
const parmak = () => matchMedia('(pointer: coarse)').matches;
/** Over chosen words: what kind of line it is, how the words look, their colour, copy. `link` opens it at the address field (⌘K). */
export function FormatBubble({ onFmt, tur, onTur, onKopya, link, onLinkDone }: { onFmt: (f: Fmt) => void; tur: BlockType; onTur: (t: BlockType) => void; onKopya: () => void; link: number; onLinkDone: () => void }) {
  const [pop, setPop] = useState<'' | 'color' | 'link'>(''), [el] = useState(parmak), [url, setUrl] = useState(''), saved = useRef<Range | null>(null), yer = useRef<DOMRect | null>(null);
  const adres = () => { const s = getSelection(); saved.current = s?.rangeCount ? s.getRangeAt(0).cloneRange() : null; setUrl(''); setPop('link'); };
  useEffect(() => { if (link) adres(); }, [link]);
  useEffect(() => onLinkDone, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the chosen words stay in sight above the tools
  useEffect(() => {
    if (!el) return; let t = 0; const bak = () => { clearTimeout(t); t = window.setTimeout(() => {
      const n = getSelection()?.anchorNode, r = secimYeri(), b = document.querySelector('.balon.rihtim')?.getBoundingClientRect(), sc = (n instanceof Element ? n : n?.parentElement)?.closest('.cb-scroll, .cr-ic');
      if (r && b && sc && r.bottom + 26 > b.top) sc.scrollTop += Math.min(r.bottom + 26 - b.top, Math.max(0, r.top - sc.getBoundingClientRect().top - 60)); // a long choice keeps its beginning
    }, 90); };
    bak(); addEventListener('klavye', bak); return () => { clearTimeout(t); removeEventListener('klavye', bak); };
  }, [el]);
  const renkler = <>{TEXT_COLORS.map((c) => <button key={c || 'd'} type="button" className="harf" aria-label={c ? `Text ${c}` : 'Default color'} style={{ background: c || undefined }} onClick={() => { setPop(''); onFmt({ color: c }); }}>A</button>)}</>;
  const arkalar = <>{['', ...HL_COLORS].map((c) => <button key={c || 'n'} type="button" aria-label={c ? `Background ${c}` : 'No background'} style={{ background: c || undefined }} onClick={() => { setPop(''); onFmt({ hl: c }); }}>{c ? '' : <X size={16} />}</button>)}</>;
  const turler = TURLER.map(([t, l, I]) => <button key={t} type="button" className={`eb-btn${tur === t ? ' on' : ''}`} aria-label={l} title={l} aria-pressed={tur === t} onClick={() => onTur(tur === t ? 'text' : t)}><I size={17} /></button>);
  const dug = (label: string, I: typeof Bold, f: () => void): ReactNode => <button type="button" className="eb-btn" aria-label={label} title={label} onClick={f}><I size={17} /></button>;
  const fmt = (label: string, f: Fmt, I: typeof Bold) => <button type="button" className="eb-btn" aria-label={label} title={label} onClick={() => onFmt(f)}><I size={17} /></button>;
  return (
    <Acilir yer={() => (yer.current = secimYeri() ?? yer.current)} en={el ? 420 : 344} ust={!el} rihtim={el} label="How the words look" className={`balon${el ? ' rihtim' : ''}`}>
      {pop === 'link' ? (
        <form className="ac-ad" onSubmit={(e) => { e.preventDefault(); let v = url.trim(); if (!v) return; if (!/^(https?:\/\/|\/)/i.test(v)) v = 'https://' + v; const s = getSelection(); if (saved.current && s) { s.removeAllRanges(); s.addRange(saved.current); } setPop(''); onFmt({ link: v }); }}>
          <input autoFocus value={url} placeholder="Paste a link…" aria-label="Paste a link…" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setPop(''); } }} /><button type="submit" className="eb-btn" aria-label="Add"><Check size={17} /></button>
        </form>
      ) : pop === 'color' ? <div className="ac-ic">
        {el && <div className="ac-r">{renkler}</div>}
        <div className="ac-r">{arkalar}{el && dug('Back', ChevronLeft, () => setPop(''))}</div>
      </div> : el ? <div className="ac-ic"><div className="ac-d">{turler}{dug('Copy', ClipboardCopy, onKopya)}
        {fmt('Bold', 'b', Bold)}{fmt('Italic', 'i', Italic)}{fmt('Underline', 'u', Underline)}{fmt('Strikethrough', 's', Strikethrough)}
        {dug('Colours', Baseline, () => setPop('color'))}{dug('Behind the chosen words', Highlighter, () => setPop('color'))}{dug('Link', Link2, adres)}{fmt('Link to a page', 'page', FileText)}</div>
      </div> : <div className="ac-ic"><div className="ac-d">{turler}</div>
        <div className="ac-d">{fmt('Bold', 'b', Bold)}{fmt('Italic', 'i', Italic)}{fmt('Underline', 'u', Underline)}{fmt('Strikethrough', 's', Strikethrough)}
        {dug('Behind the chosen words', Highlighter, () => setPop('color'))}{dug('Link', Link2, adres)}
        {fmt('Link to a page', 'page', FileText)}</div>
        <div className="ac-r">{renkler}</div>
        <button type="button" className="ac-s" onClick={onKopya}><ClipboardCopy size={17} /><span>Copy</span></button>
      </div>}
    </Acilir>
  );
}

export type Preset = 'cols2' | 'cols3' | 'imgtext' | 'gallery' | 'cards';
export const PRESETS: [Preset, string, typeof Bold][] = [
  ['cols2', '2 columns', Columns2], ['cols3', '3 columns', Columns3], ['imgtext', 'Picture and text', PanelsTopLeft], ['gallery', '3 pictures', LayoutGrid], ['cards', '3 notes', Rows3],
];

/** Bağlantı yapıştırınca: bağlantı / kart / gömme. */
export function PasteChoice({ url, onPick }: { url: string; onPick: (k: 'link' | 'card' | 'embed' | null) => void }) {
  const host = (() => { try { return new URL(url).hostname; } catch { return url; } })();
  return (
    <div className="paste-choice" role="dialog" aria-label="Paste link as">
      <span className="small muted">{host}</span>
      <button type="button" className="btn btn-glass btn-sm" onMouseDown={hold} onClick={() => onPick('link')}><Link2 size={13} />Link</button>
      <button type="button" className="btn btn-glass btn-sm" onMouseDown={hold} onClick={() => onPick('card')}><ImageIcon size={13} />Card</button>
      <button type="button" className="btn btn-glass btn-sm" onMouseDown={hold} onClick={() => onPick('embed')}><Code2 size={13} />Embed</button>
    </div>
  );
}

/** Gömülebilir adres (YouTube, Vimeo, Spotify, SoundCloud, Google Maps, Figma, CodePen…). */
export function embedSrc(url: string): string | null {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\./, '');
    if (h === 'youtube.com' || h === 'm.youtube.com') { const v = u.searchParams.get('v') ?? u.pathname.split('/shorts/')[1]; return v ? `https://www.youtube-nocookie.com/embed/${v}` : null; }
    if (h === 'youtu.be') return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (h === 'vimeo.com') return `https://player.vimeo.com/video/${u.pathname.split('/').filter(Boolean)[0]}`;
    if (h === 'open.spotify.com') return `https://open.spotify.com/embed${u.pathname}`;
    if (h === 'soundcloud.com') return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}`;
    if (h === 'figma.com') return `https://www.figma.com/embed?embed_host=journal&url=${encodeURIComponent(url)}`;
    if (h === 'codepen.io') return url.replace('/pen/', '/embed/');
    if (h.startsWith('google.') && u.pathname.startsWith('/maps')) return `https://maps.google.com/maps?q=${encodeURIComponent(u.searchParams.get('q') ?? u.pathname.split('/place/')[1] ?? '')}&output=embed`;
    if (h === 'docs.google.com') return url.replace(/\/edit.*$/, '/preview');
    return null;
  } catch { return null; }
}
export function EmbedBlock({ url }: { url?: string }) {
  if (!url) return <p className="small muted">No link.</p>;
  const src = embedSrc(url);
  if (!src) return <a className="card link-card" href={url} target="_blank" rel="noopener noreferrer"><Link2 size={16} /><div><b>{new URL(url).hostname}</b><div className="small muted">This site can’t be embedded · open link</div></div></a>;
  return <div className="embed-block"><iframe src={src} title="Embedded content" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-presentation" /></div>;
}

/** Yapıştırılan çok satırlı metni bloklara böler. */
export function splitLines(t: string): { type: BlockType; text: string; checked?: boolean }[] {
  return t.replace(/\r/g, '').split('\n').filter((l) => l.trim()).map((l) => {
    const s = l.trim();
    let m: RegExpExecArray | null;
    if ((m = /^#{3}\s+(.*)$/.exec(s))) return { type: 'h3', text: m[1] };
    if ((m = /^#{2}\s+(.*)$/.exec(s))) return { type: 'h2', text: m[1] };
    if ((m = /^#\s+(.*)$/.exec(s))) return { type: 'h1', text: m[1] };
    if ((m = /^[-*•]\s*\[( |x)\]\s+(.*)$/i.exec(s))) return { type: 'todo', text: m[2], checked: m[1].toLowerCase() === 'x' };
    if ((m = /^\[( |x)\]\s+(.*)$/i.exec(s))) return { type: 'todo', text: m[2], checked: m[1].toLowerCase() === 'x' };
    if ((m = /^([☐☑])\s*(.*)$/.exec(s))) return { type: 'todo', text: m[2], checked: m[1] === '☑' };
    if ((m = /^[-*•–]\s+(.*)$/.exec(s))) return { type: 'bullet', text: m[1] };
    if ((m = /^\d+[.)]\s+(.*)$/.exec(s))) return { type: 'numbered', text: m[1] };
    if ((m = /^>\s+(.*)$/.exec(s))) return { type: 'quote', text: m[1] };
    return { type: 'text', text: s };
  });
}
