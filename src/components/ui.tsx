import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { PenLine, Undo2, X } from 'lucide-react';
import { errText } from '../lib/supabase';
import { GlassLayer } from '../su19/parts';
import { play } from '../su19/sound';

// ── Notifications ────────────────────────────────────────
type Toast = { id: number; text: string; err?: boolean; undo?: () => void };
const ToastCtx = createContext<{ ok: (t: string, undo?: () => void) => void; fail: (e: unknown) => void }>({ ok: () => {}, fail: () => {} });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, err?: boolean, undo?: () => void) => {
    const id = ++seq.current;
    if (err) play('error'); else if (undo) play('remove');
    setList((l) => [...l, { id, text, err, undo }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), err || undo ? 6500 : 3000);
  }, []);
  const value = useRef({ ok: (t: string, undo?: () => void) => push(t, false, undo), fail: (e: unknown) => push(errText(e), true) }).current;
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast${t.err ? ' err' : ''}${t.undo ? ' has-undo' : ''}`}>
            {t.text}
            {t.undo && <button type="button" className="toast-undo" data-snd="undo" onClick={() => { t.undo!(); setList((l) => l.filter((x) => x.id !== t.id)); }}><Undo2 size={13} />Undo</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ── Diyalog ────────────────────────────────────────────
export function Dialog({ title, onClose, children, wide, onAway, yan }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; /** Escape or a touch beside the window: for windows that save by themselves. Without it the window asks before it throws written words away */ onAway?: () => void; /** beside the title */ yan?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), yazdi = useRef(false), [sor, setSor] = useState(false), git = useRef(() => {});
  git.current = () => { if (onAway) onAway(); else if (yazdi.current && !sor) setSor(true); else onClose(); };
  useEffect(() => { play('open'); return () => play('close'); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) git.current(); };
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('.cr-ic :is(input, textarea, select, button)')?.focus(); // once only: a second time would pull the caret out of the line she is writing
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && git.current()}>
      <GlassLayer />
      <div className="dialog" data-g="pop" onInput={(e) => { const t = e.target as HTMLElement; if (t.closest('form') && !t.matches('[type="search"], [type="checkbox"], [type="radio"], [type="range"]')) yazdi.current = true; }} role="dialog" aria-modal="true" aria-label={title} ref={ref} style={wide ? { width: 'min(860px,100%)' } : undefined}>
        <h2>{title}{yan}</h2>
        {sor && <div className="kaydsiz" role="alert"><b>Your words are not saved yet.</b><button type="button" className="btn btn-primary btn-sm" onClick={() => setSor(false)}><PenLine size={14} />Keep writing</button><button type="button" className="btn btn-glass btn-sm" onClick={onClose}><X size={14} />Close without saving</button></div>}
        <div className="cr-ic scroller"><div className="cr-ic-in"><GlassLayer scroll />{children}</div></div>
      </div>
    </div>,
    document.getElementById('root') ?? document.body,
  );
}

/** Page içi onay (tarayıcı confirm() kullanılmaz). */
export function ConfirmButton({ label, confirmText, onConfirm, className = 'btn btn-ghost' }: { label: ReactNode; confirmText: string; onConfirm: () => void; className?: string }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <button type="button" className={className} onClick={() => setAsk(true)}>{label}</button>;
  return (
    <span className="confirm">
      {confirmText}
      <button type="button" className="btn btn-danger btn-sm" onClick={() => { setAsk(false); onConfirm(); }}>Yes</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsk(false)}>Cancel</button>
    </span>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" className="anahtar" data-g="toggle" data-v={checked ? 1 : 0} data-snd={checked ? 'off' : 'on'} aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />;
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><span className="script">{title}</span>{children}</div>;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toLocaleString('en-US', { maximumFractionDigits: 1 })} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toLocaleString('en-US', { maximumFractionDigits: 1 })} MB`;
  return `${(n / 1024 ** 3).toLocaleString('en-US', { maximumFractionDigits: 2 })} GB`;
}
