// Canlı biçimli metin alanı (contenteditable). Yazarken kalın/italik/renk/bağlantı doğrudan görünür; işaretler hiç görünmez.
// Saklanan değer inline.tsx söz dizimidir (rich.ts). Kod blokları için aynı arayüzü sağlayan textarea uyarlayıcısı da burada.
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, type ClipboardEvent as RCE, type CSSProperties, type KeyboardEvent as RKE } from 'react';
import { getSel, hasLiveMarkup, plainLen, plainText, serialize, setSel, splitAt, toHtml } from './rich';

/** Blok düzenleyicinin metin alanına erişimi (zengin ya da düz). Konumlar: "tok" = saklanan metindeki konum. */
export interface Ed {
  rich: boolean; el: HTMLElement;
  focus(): void;
  text(): string;
  collapsed(): boolean;
  atStart(): boolean;
  split(): [string, string];
  before(): string; after(): string;
  caret(at: number | 'end', end?: number): void;
  /** DOM'u saklanan metinden yeniden kur (seçim korunur). */
  normalize(): void;
}

export function areaEd(el: HTMLTextAreaElement): Ed {
  return {
    rich: false, el,
    focus: () => el.focus(),
    text: () => el.value,
    collapsed: () => el.selectionStart === el.selectionEnd,
    atStart: () => el.selectionStart === 0 && el.selectionEnd === 0,
    split: () => [el.value.slice(0, el.selectionStart), el.value.slice(el.selectionEnd)],
    before: () => el.value.slice(0, el.selectionStart), after: () => el.value.slice(el.selectionEnd),
    caret: (at, end) => { const a = at === 'end' ? el.value.length : at; el.setSelectionRange(a, end ?? a); },
    normalize: () => {},
  };
}

export interface RichProps {
  value: string; className: string; placeholder: string; style?: CSSProperties; label: string;
  titleOf?: (id: string) => string | undefined; onOpenPage?: (id: string) => void;
  onInput: (text: string, before: string) => void; onKeyDown: (e: RKE<HTMLElement>) => void;
  onFocus: () => void; onBlur: () => void; onPaste: (e: RCE<HTMLElement>) => void;
}

export const RichText = forwardRef<Ed, RichProps>(function RichText(p, ref) {
  const el = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  const composing = useRef(false);
  const titleOf = useRef(p.titleOf); titleOf.current = p.titleOf;
  const render = (v: string, keep: boolean) => {
    const node = el.current!; const s = keep && document.activeElement === node ? getSel(node) : null;
    node.innerHTML = toHtml(v, titleOf.current);
    node.classList.toggle('is-empty', !v);
    last.current = v;
    if (s) setSel(node, s.s, s.e);
  };
  useLayoutEffect(() => { if (p.value !== last.current) render(p.value, true); });
  const api: Ed = {
    rich: true, get el() { return el.current!; },
    focus: () => el.current?.focus(),
    text: () => serialize(el.current!),
    collapsed: () => { const s = getSel(el.current!); return !s || s.s === s.e; },
    atStart: () => { const s = getSel(el.current!); return !!s && s.s === 0 && s.e === 0; },
    split: () => splitAt(el.current!),
    before: () => { const s = getSel(el.current!); return plainText(el.current!).slice(0, s?.s ?? 0); },
    after: () => { const s = getSel(el.current!); return plainText(el.current!).slice(s?.e ?? 0); },
    caret: (at, end) => {
      const node = el.current!; const v = last.current ?? '';
      const a = at === 'end' ? plainText(node).length : plainLen(v.slice(0, at));
      setSel(node, a, end == null ? a : plainLen(v.slice(0, end)));
    },
    normalize: () => { const t = serialize(el.current!); render(t, true); p.onInput(t, api.before()); },
  };
  useImperativeHandle(ref, () => api);
  // Sayfa başlığı değişince mention çiplerini güncelle
  useEffect(() => { const node = el.current; if (!node) return; node.querySelectorAll<HTMLElement>('.pg-mention').forEach((c) => { const t = p.titleOf?.(c.dataset.page!); if (t && c.textContent !== t) c.textContent = t; }); });

  const input = () => {
    if (composing.current) return;
    const node = el.current!;
    let t = serialize(node);
    if (hasLiveMarkup(node)) {
      // **kalın** yazıldı: işaretleri kaldırıp biçime çevir, imleç aynı yerde kalsın
      const s = getSel(node); const oldLen = plainText(node).length;
      node.innerHTML = toHtml(t, titleOf.current);
      const cut = oldLen - plainText(node).length;
      if (s) setSel(node, Math.max(0, s.s - cut));
      t = serialize(node);
    }
    node.classList.toggle('is-empty', !t);
    last.current = t;
    p.onInput(t, api.before());
  };
  return (
    <div ref={el} className={`rich ${p.className}`} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={p.label}
      data-placeholder={p.placeholder} spellCheck style={p.style} tabIndex={0}
      onInput={input} onKeyDown={p.onKeyDown} onFocus={p.onFocus} onBlur={p.onBlur}
      onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; input(); }}
      onPaste={(e) => {
        p.onPaste(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        const txt = e.clipboardData.getData('text/plain');
        if (txt) document.execCommand('insertText', false, txt);
      }}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        const chip = t.closest<HTMLElement>('.pg-mention');
        if (chip?.dataset.page) { e.preventDefault(); p.onOpenPage?.(chip.dataset.page); return; }
        const a = t.closest('a');
        if (a && (e.metaKey || e.ctrlKey)) { e.preventDefault(); window.open(a.getAttribute('href') ?? '', '_blank', 'noopener'); }
      }} />
  );
});
