// Şablon seçici ve "şablon olarak kaydet" penceresi. Tüm türler (günlük, proje, fırsat, fikir, sayfa) aynı bileşenleri kullanır.
import { useState, type FormEvent } from 'react';
import { BookmarkPlus, FilePlus2, Plus, Settings2, Star, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConfirmButton, Dialog, Field, useToast } from './ui';
import { KIND_LABEL, KIND_PLURAL, openNewTemplate, summary, useDefaultTemplate, useTemplateMutations, useTemplatesFor, type DefaultKey, type Snap, type Template, type TemplateKind } from '../lib/templates';

/** Şablonları kullanıcının verdiği kategoriye göre gruplar (kategorisizler başta, sıra korunur). */
export function groupByCategory(list: Template[], primary?: TemplateKind): [string, Template[]][] {
  const m = new Map<string, Template[]>();
  for (const t of list) { const k = t.category?.trim() || (primary && t.kind !== primary ? `${KIND_PLURAL[t.kind]} (any page template works here)` : ''); m.set(k, [...(m.get(k) ?? []), t]); }
  return [...m.entries()].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : 0));
}

const ICONS = ['📄', '💡', '🔍', '🎨', '🗒️', '🛠️', '🏁', '📸', '✨', '📚', '🌸', '🔮', '☀️', '📣', '🖼️', '✦', '🌙', '📝', '🎯', '🧩'];

function Card({ t, mine, isDefault, onPick, onDefault, onDelete }: { t: Template; mine: boolean; isDefault: boolean; onPick: () => void; onDefault?: () => void; onDelete?: () => void }) {
  return (
    <div className={`tpl-card${isDefault ? ' is-default' : ''}`}>
      <button type="button" className="tpl-main" onClick={onPick} title={`Create from “${t.name}”`}>
        <span className="tpl-ico" aria-hidden="true">{t.icon ?? '📄'}</span>
        <span className="tpl-txt"><b>{t.name}</b><small>{t.description || summary(t)}</small><small className="tpl-sum">{summary(t)}</small></span>
      </button>
      <span className="tpl-acts">
        {onDefault && <button type="button" className={`btn btn-ghost btn-sm icon-btn${isDefault ? ' on' : ''}`} aria-pressed={isDefault} onClick={onDefault} aria-label={isDefault ? `Stop using ${t.name} by default` : `Use ${t.name} by default`} title={isDefault ? 'Default · click to unset' : 'Use by default'}><Star size={14} fill={isDefault ? 'currentColor' : 'none'} /></button>}
        {mine && onDelete && <ConfirmButton className="btn btn-ghost btn-sm icon-btn" label={<Trash2 size={14} />} confirmText={`Delete “${t.name}”?`} onConfirm={onDelete} />}
      </span>
    </div>
  );
}

/** Şablon seç: kendi şablonların + yerleşikler. `blank` verilirse "boş" seçeneği de çıkar. */
export function TemplatePicker({ kind, extra, title, onPick, onBlank, blankLabel = 'Start blank', onClose, offerDefault }: {
  kind: TemplateKind; extra?: TemplateKind[]; title?: string; onPick: (t: Template) => void | Promise<void>; onBlank?: () => void | Promise<void>; blankLabel?: string; onClose: () => void; offerDefault?: boolean;
}) {
  const { mine, builtin, defId, missing } = useTemplatesFor(kind, extra);
  const dk: DefaultKey = kind;
  const def = useDefaultTemplate();
  const mut = useTemplateMutations();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (f: () => void | Promise<void>) => { if (busy) return; setBusy(true); try { await f(); onClose(); } catch (x) { toast.fail(x); setBusy(false); } };
  return (
    <Dialog title={title ?? `New ${KIND_LABEL[kind].toLowerCase()} from template`} onClose={onClose} wide>
      <div className="tpl-pick">
        {onBlank && <button type="button" className="tpl-blank" disabled={busy} onClick={() => run(onBlank)}><FilePlus2 size={18} /><b>{blankLabel}</b><small>Nothing pre-filled</small></button>}
        {missing && <p className="small tpl-warn">Your own templates can’t load yet. Apply migration <code>0022_templates.sql</code> once, then they appear here. Built-in templates still work.</p>}
        <h3 className="tpl-h">My templates</h3>
        {mine.length === 0
          ? <p className="small muted tpl-empty">None yet. Open any {KIND_LABEL[kind].toLowerCase()}, choose <b>⋯ More → Save as template</b>, and it shows up here.</p>
          : groupByCategory(mine, kind).map(([cat, list]) => <div key={cat || '_'}>{cat && <h4 className="tpl-cat">{cat}</h4>}<div className="tpl-grid">{list.map((t) => <Card key={t.id} t={t} mine isDefault={defId === t.id} onPick={() => run(() => onPick(t))} onDefault={offerDefault ? () => def.set(dk, defId === t.id ? null : t.id) : undefined}
            onDelete={() => { mut.remove(t.id).then(() => { if (defId === t.id) def.set(dk, null); toast.ok('Template deleted'); }).catch(toast.fail); }} />)}</div></div>)}
        <h3 className="tpl-h">Built-in</h3>
        {groupByCategory(builtin, kind).map(([cat, list]) => <div key={cat || '_'}>{cat && <h4 className="tpl-cat">{cat}</h4>}<div className="tpl-grid">{list.map((t) => <Card key={t.id} t={t} mine={false} isDefault={defId === t.id} onPick={() => run(() => onPick(t))} onDefault={offerDefault ? () => def.set(dk, defId === t.id ? null : t.id) : undefined} />)}</div></div>)}
      </div>
      <div className="foot"><span className="row" style={{ gap: 6 }}><button type="button" className="btn btn-glass btn-sm" onClick={() => { onClose(); openNewTemplate(kind); }}><Plus size={14} />New template</button><Link className="btn btn-ghost btn-sm" to="/settings#templates" onClick={onClose}><Settings2 size={14} />Manage</Link></span><button type="button" className="btn btn-ghost" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}

/** Mevcut bir kaydı şablon olarak kaydet. `kinds`: bu kaydın kaydedilebileceği türler (ilki varsayılan). */
export function SaveTemplateDialog({ kinds, name, icon, capture, onClose }: {
  kinds: TemplateKind[]; name: string; icon?: string | null; capture: (kind: TemplateKind) => Promise<Snap>; onClose: () => void;
}) {
  const [kind, setKind] = useState<TemplateKind>(kinds[0]);
  const [cat, setCat] = useState('');
  const [n, setN] = useState(name);
  const [ic, setIc] = useState(icon || '📄');
  const [desc, setDesc] = useState('');
  const [replace, setReplace] = useState('');
  const [busy, setBusy] = useState(false);
  const { mine, missing } = useTemplatesFor(kind);
  const cats = [...new Set(mine.map((t) => t.category).filter(Boolean))] as string[];
  const mut = useTemplateMutations();
  const toast = useToast();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!n.trim()) return toast.fail(new Error('Give the template a name.'));
    setBusy(true);
    try {
      const content = await capture(kind);
      await mut.save({ kind, name: n, icon: ic, description: desc || null, category: cat || null, content }, replace || undefined);
      toast.ok(replace ? 'Template updated ✦' : 'Saved as template ✦'); onClose();
    } catch (x) {
      toast.fail(missing || /templates/.test(String((x as Error)?.message)) ? new Error('Couldn’t save: apply migration 0022_templates.sql first.') : x); setBusy(false);
    }
  }
  return (
    <Dialog title="Save as template" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
        <Field label="Template name"><input id="tpl-name" className="input" value={n} onChange={(e) => setN(e.target.value)} maxLength={80} /></Field>
        {kinds.length > 1 && <Field label="Use it for"><select id="tpl-kind" className="select" value={kind} onChange={(e) => { setKind(e.target.value as TemplateKind); setReplace(''); }}>{kinds.map((k) => <option key={k} value={k}>{KIND_PLURAL[k]}</option>)}</select></Field>}
        <div className="field"><span>Icon</span>
          <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{[...new Set([ic, ...ICONS])].map((i) => <button type="button" key={i} className={`tpl-ic${ic === i ? ' on' : ''}`} onClick={() => setIc(i)} aria-label={`Icon ${i}`} aria-pressed={ic === i}>{i}</button>)}</div>
        </div>
        <Field label="Category (optional, your own word)"><input id="tpl-cat" className="input" list="tpl-cats" value={cat} onChange={(e) => setCat(e.target.value)} placeholder="e.g. Journal, Studio, Client work" maxLength={40} /><datalist id="tpl-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
        <Field label="Short description (optional)"><input id="tpl-desc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="When do I use this?" maxLength={140} /></Field>
        {mine.length > 0 && <Field label="Save as"><select id="tpl-replace" className="select" value={replace} onChange={(e) => { setReplace(e.target.value); const t = mine.find((x) => x.id === e.target.value); if (t) { setN(t.name); setIc(t.icon ?? ic); setDesc(t.description ?? ''); setCat(t.category ?? ''); } }}>
          <option value="">A new template</option>{mine.map((t) => <option key={t.id} value={t.id}>Replace “{t.name}”</option>)}</select></Field>}
        <p className="small muted" style={{ margin: 0 }}>A snapshot of what it looks like now is saved. Later changes to the original don’t affect the template.</p>
        <div className="foot"><span /><div className="row"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}><BookmarkPlus size={15} />{replace ? 'Update template' : 'Save template'}</button></div></div>
      </form>
    </Dialog>
  );
}
