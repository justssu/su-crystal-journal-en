// Güvenlik ağı: simgesi olmayan her .btn düğmesine metnine göre bir simge ekler (kural: hiçbir buton simgesiz kalmaz).
import { renderToStaticMarkup } from 'react-dom/server';
import { ArrowLeft, Check, CirclePlus, Clock, Copy, ExternalLink, FileUp, Lightbulb, Pencil, RotateCcw, Save, Search, Send, Share2, Sparkles, Trash2, X, type LucideIcon } from 'lucide-react';

const RULES: [RegExp, LucideIcon][] = [
  [/\b(delete|remove|discard)\b|sil|kaldır|iptal et/i, Trash2], [/\b(cancel|close|dismiss|no)\b|iptal|kapat|vazgeç|hayır/i, X],
  [/\b(save|update|apply)\b|kaydet|güncelle|uygula/i, Save], [/\b(back|return|all)\b|geri|dön|tüm /i, ArrowLeft],
  [/\b(add|new|create|start)\b|ekle|yeni|oluştur|başla/i, CirclePlus], [/\b(copy|duplicate)\b|kopyala/i, Copy],
  [/\b(share|tweet|publish|post)\b|paylaş|tweet|yayınla/i, Share2], [/\b(open|go|connect|link|visit)\b|aç\b|git\b|bağlan|bağla/i, ExternalLink],
  [/\b(choose|select|upload|file|import)\b|seç|yükle|dosya/i, FileUp], [/\b(idea|suggest|another)\b|fikir|öner|başka/i, Lightbulb],
  [/\b(schedule|snooze|postpone|today|tomorrow|time)\b|planla|ertele|bugüne|yarına|saat/i, Clock], [/\b(edit|change|rename)\b|düzenle|değiştir/i, Pencil],
  [/\b(search|find)\b|ara\b|bul\b/i, Search], [/\b(refresh|reset|retry|again|reload)\b|yenile|sıfırla|tekrar/i, RotateCcw],
  [/\b(ok|done|confirm|yes|finish)\b|tamam|onayla|evet|yaptım/i, Check], [/\b(send|notify)\b|gönder|bildirim/i, Send],
];
const cache = new Map<LucideIcon, string>();
const markup = (I: LucideIcon) => { let m = cache.get(I); if (!m) { m = renderToStaticMarkup(<I size={14} />); cache.set(I, m); } return m; };

function decorate(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('button.btn, a.btn, .btn').forEach((b) => {
    if (b.dataset.autoIc || b.querySelector('svg,img') || b.classList.contains('icon-btn') || b.classList.contains('icon-only')) return;
    const t = (b.textContent ?? '').trim();
    if (!t) return;
    const Icon = RULES.find(([re]) => re.test(t))?.[1] ?? Sparkles;
    const s = document.createElement('span');
    s.className = 'auto-ic'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = markup(Icon);
    b.dataset.autoIc = '1';
    b.insertBefore(s, b.firstChild);
  });
}
export function startAutoIcons() {
  let queued = false;
  const run = () => { queued = false; decorate(document); };
  decorate(document);
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } }).observe(document.body, { childList: true, subtree: true });
}
