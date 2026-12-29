import { KayanYazi } from '../components/KayanYazi';
import { Gorseller, useEkler } from '../components/Ekler';
import { FikirResmi } from '../su19/parts';
import { Zaman } from '../components/Zaman';
import { renkOf } from '../su19/pal';
import { SesDugme, yeniFikir } from '../su19/ses/SesKaydi';
import { Sesler, YerelCalar } from '../su19/ses/SesCalar';
import { sesAdi, useBekleyen } from '../su19/ses/depo';
import { DbPage, DbToggle, useDbMode } from '../components/db/DbSwitch';
import { DragList, DragRow, SortPicker, sortList, useListPrefs, useReorder } from '../lib/listSort';
import { useState, type FormEvent } from 'react';
import { Yildiz } from '../components/FavButton';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FolderHeart, Gem, LayoutTemplate, Plus, Sparkles, Star } from 'lucide-react';
import { RecordMenu } from '../components/RecordMenu';
import { TemplatePicker } from '../components/TemplateUI';
import type { IdeaSnap } from '../lib/templates';
import { useNfts } from '../lib/nft';
import { PageHead } from '../components/Shell';
import { ConfirmButton, Dialog, Empty, Field, useToast } from '../components/ui';
import { TagList, TagPicker } from '../components/TagPicker';
import { useIdeas, useProjects, useRowMutation, useSoftDelete } from '../lib/data';

import { ilkSatir } from '../lib/yazi';
import { slugify, supabase } from '../lib/supabase';
import { IDEA_CATEGORY_LABEL, type Idea, type IdeaCategory } from '../lib/types';

const yildizli = (i: Partial<Idea>) => i.props?.star === true;
/** the star of an idea: it changes on the screen at once and is saved behind it */
function useYildizla() {
  const qc = useQueryClient(), toast = useToast();
  return async (id: string, on: boolean) => {
    const koy = (v: boolean) => qc.setQueryData<Idea[]>(['ideas'], (l) => l?.map((i) => (i.id === id ? { ...i, props: { ...i.props, star: v } } : i)));
    await qc.cancelQueries({ queryKey: ['ideas'] }); koy(on); const { error } = await supabase.rpc('set_prop', { p_table: 'ideas', p_id: id, p_key: 'star', p_value: on ? true : null }); if (error) { koy(!on); toast.fail(error); }
  };
}

export default function IdeasPage() {
  const [dbOn, toggleDb] = useDbMode('ideas');
  const ideas = useIdeas();
  const projects = useProjects();
  const nfts = useNfts();
  const [cat, setCat] = useState('');
  const [edit, setEdit] = useState<Partial<Idea> | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [tpl, setTpl] = useState(false);
  const bekle = useBekleyen((h) => h.k === 'fikir' && !h.project_id).filter((s) => !(ideas.data ?? []).some((i) => s.hedef?.k === 'fikir' && s.hedef.id === i.id));
  const lp = useListPrefs('ideas', 'date');
  const reorder = useReorder('ideas', [['ideas']]);
  const list = sortList((ideas.data ?? []).filter((i) => (!cat || i.category === cat) && (showArchived || i.status !== 'archived')), lp.mode, { date: (i) => i.created_at, desc: true, name: (i) => i.title });
  // on top stand only the ones she gave a star; every idea, starred or not, also stays in the list below
  const yildizla = useYildizla(), sec = (ideas.data ?? []).filter((i) => yildizli(i) && i.status !== 'archived').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const turler = (Object.keys(IDEA_CATEGORY_LABEL) as IdeaCategory[]).filter((k) => k === cat || ideas.data?.some((i) => i.category === k)), arsivli = showArchived || ideas.data?.some((i) => i.status === 'archived');
  if (dbOn) return <DbPage title="Ideas & Notes" entity="idea" toggle={toggleDb} />;
  return (
    <>
      <PageHead title="Ideas & Notes" sub="Write it down at once, give a star to what matters."><DbToggle on={false} toggle={toggleDb} /><button type="button" className="btn btn-glass icon-btn" aria-label="From template" title="From template" onClick={() => setTpl(true)}><LayoutTemplate size={16} /></button><SesDugme yazi className="btn btn-glass" boy={15} hedef={() => yeniFikir()} /><button type="button" data-ui className="btn btn-primary" onClick={() => setEdit({ category: (cat || 'art') as IdeaCategory })}><Plus size={15} />New idea</button></PageHead>
      {!!ideas.data?.length && <section className="glass panel yildizli">
        <div className="panel-head"><h2><Star size={18} fill="currentColor" />Starred</h2></div>
        {sec.length ? <div className="baloncuk">{sec.map((i) => (
          <div key={i.id} className="bal" data-r={renkOf(i.id)}><button type="button" onClick={() => setEdit(i)}><FikirResmi id={i.id} size={104} /><b className="no-i18n">{i.title}</b></button><small className="ink"><Zaman at={i.created_at} /><Yildiz on ad="Take the star away" onClick={() => void yildizla(i.id, false)} /></small></div>
        ))}</div> : <p className="small">Touch the little star in the corner of a note: it will stand here too.</p>}
      </section>}
      <div className="row">
        {turler.length > 1 && <div className="seg" style={{ flexWrap: 'wrap' }}>
          <button type="button" data-ui className={cat === '' ? 'on' : ''} onClick={() => setCat('')}>All</button>
          {turler.map((k) => <button type="button" key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{IDEA_CATEGORY_LABEL[k]}</button>)}
        </div>}
        <SortPicker id="isort" mode={lp.mode} onChange={lp.setMode} options={['manual', 'date', 'name']} />
        {arsivli && <label className="row small" style={{ gap: 6, cursor: 'pointer' }}><input id="i-arch" type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />Show archive</label>}
      </div>
      {!!bekle.length && <section className="glass panel ses-l">{bekle.map((s) => <YerelCalar key={s.id} s={s} />)}</section>}
      {!ideas.isLoading && list.length === 0 && !bekle.length && <section className="glass panel"><Empty title="The idea notebook is empty">Write everything that comes to mind here; turn it into a project when it’s ready.</Empty></section>}
      <DragList ids={list.map((i) => i.id)} enabled={lp.mode === 'manual'} onMove={(a, b) => reorder(list.map((i) => i.id), a, b)}>
      <div className="cards">
        {list.map((i) => {
          const proj = projects.data?.find((p) => p.id === i.converted_project_id);
          const linked = projects.data?.find((p) => p.id === i.project_id);
          const work = nfts.data?.items.find((n) => i.body && (i.body.includes(n.opensea) || (n.superrare && i.body.includes(n.superrare))));
          return (
            <DragRow key={i.id} id={i.id} enabled={lp.mode === 'manual'} className="card-drag">
            <div className="glass panel proj-card fikir-k" data-r={renkOf(i.id)} onClick={() => setEdit(i)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setEdit(i)} style={{ opacity: i.status === 'archived' ? 0.6 : 1 }}>
              <div className="fikir-u"><span className="chip">{IDEA_CATEGORY_LABEL[i.category]}</span><span className="small muted"><Zaman at={i.created_at} /></span><Yildiz on={yildizli(i)} ad={yildizli(i) ? 'Take the star away' : 'Give it a star'} onClick={() => void yildizla(i.id, !yildizli(i))} /></div>
              <div className="fikir-b"><FikirResmi id={i.id} size={56} /><h3>{i.title}</h3></div>
              <TagList type="idea" id={i.id} />
              {i.body && <KayanYazi>{i.body}</KayanYazi>}
              <Gorseller type="idea" id={i.id} /><Sesler type="idea" id={i.id} />
              {proj && <span className="small" style={{ color: 'var(--teal-600)' }}>✓ Turned into project: {proj.title}</span>}
              {(linked || work) && <div className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
                {linked && <Link className="chip chip-on-soft" to={`/projects/${linked.slug}`}><FolderHeart size={12} />{linked.title}</Link>}
                {work && <Link className="chip chip-on-soft" to={`/collections/${work.c}?artwork=${work.contract.slice(0, 10).toLowerCase()}-${work.tokenId}`}><Gem size={12} />{work.name}</Link>}
              </div>}
            </div>
            </DragRow>
          );
        })}
      </div>
      </DragList>
      {edit && <IdeaEditor draft={edit} onClose={() => setEdit(null)} />}
      {tpl && <TemplatePicker kind="idea" title="New idea from template" blankLabel="Blank idea" onClose={() => setTpl(false)} onBlank={() => setEdit({ category: (cat || 'art') as IdeaCategory })}
        onPick={(t) => { const c = t.content as IdeaSnap; setEdit({ title: c.title ?? '', body: c.body ?? '', category: (c.category ?? (cat || 'art')) as IdeaCategory }); }} />}
    </>
  );
}

function IdeaEditor({ draft, onClose }: { draft: Partial<Idea>; onClose: () => void }) {
  const mut = useRowMutation('ideas', ['ideas']);
  const del = useSoftDelete('ideas');
  const toast = useToast();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ title: draft.title ?? '', body: draft.body ?? '', category: (draft.category ?? 'art') as IdeaCategory, status: draft.status ?? 'new' });
  const yildizla = useYildizla(), [yildiz, setYildiz] = useState(yildizli(draft));
  // without a title the first line of the words is the title
  const ek = useEkler('idea', draft.id), baslik = f.title.trim() || ilkSatir(f.body) || (ek.var ? sesAdi() : '');
  const degisti = f.title !== (draft.title ?? '') || f.body !== (draft.body ?? '') || (!!draft.id && (f.category !== draft.category || f.status !== draft.status)) || ek.var;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function persist() {
    const row = { title: baslik, body: f.body.trim() || null, category: f.category, status: f.status };
    const idea = (await mut.mutateAsync(draft.id ? { op: 'update', id: draft.id, row } : { op: 'insert', row })) as unknown as Idea;
    await ek.bagla(idea?.id); if (!draft.id && yildiz && idea?.id) await yildizla(idea.id, true); return idea;
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!baslik) return toast.fail(new Error('Write something first.'));
    try { await persist(); toast.ok('Idea saved'); onClose(); } catch (x) { toast.fail(x); }
  }
  /** a touch beside the window or Escape: what she wrote is kept, never thrown away */
  async function birak() {
    if (!degisti || !baslik) return onClose(); if (mut.isPending) return;
    try { await persist(); toast.ok('Idea saved'); onClose(); } catch (x) { toast.fail(x); }
  }
  async function convert() {
    if (!baslik) return toast.fail(new Error('Write something first.'));
    try {
      const idea = await persist();
      const { data, error } = await supabase.rpc('convert_idea', { p_idea: idea.id, p_slug: `${slugify(baslik)}-${Date.now().toString(36).slice(-4)}` });
      if (error) throw error;
      ['projects', 'ideas', 'memory', 'progress'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      const { data: p } = await supabase.from('projects').select('slug').eq('id', data as string).single();
      toast.ok('Project created; your idea was saved to the project memory'); onClose();
      if (p) nav(`/projects/${p.slug}`);
    } catch (x) { toast.fail(x); }
  }
  return (
    <Dialog title={draft.id ? 'Idea' : 'New idea'} onClose={onClose} onAway={() => void birak()} yan={<Yildiz on={yildiz} ad={yildiz ? 'Take the star away' : 'Give it a star'} onClick={() => { setYildiz(!yildiz); if (draft.id) void yildizla(draft.id, !yildiz); }} />}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
        <Field label="Title"><input id="id-title" className="input" value={f.title} onChange={set('title')} placeholder="You can leave it empty" /></Field>
        {draft.id && <div className="field"><span>Tags</span><TagPicker type="idea" id={draft.id} /></div>}
        <Field label="Details"><textarea id="id-body" className="textarea" style={{ minHeight: 140 }} value={f.body} onChange={set('body')} /></Field>
        {ek.alan}
        <div className="grid-2">
          <Field label="Category"><select id="id-cat" className="select" value={f.category} onChange={set('category')}>{Object.entries(IDEA_CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Status"><select id="id-st" className="select" value={f.status} onChange={set('status')} disabled={f.status === 'converted'}>
            <option value="new">New</option><option value="developing">Developing</option><option value="archived">Archived</option>{f.status === 'converted' && <option value="converted">Turned into project</option>}
          </select></Field>
        </div>
        <div className="foot">
          <div className="row">
            {draft.id && <RecordMenu kind="idea" id={draft.id} title={baslik || 'Idea'} icon="💡" variant="btn" after={(e) => { if (e.type === 'duplicated') onClose(); }} />}
            {draft.id && <ConfirmButton label="Delete" confirmText="Move this idea to trash?" onConfirm={async () => { try { await del.mutateAsync(draft.id!); toast.ok('Idea deleted'); onClose(); } catch (x) { toast.fail(x); } }} />}
            {f.status !== 'converted' && <button type="button" className="btn btn-teal" onClick={convert}><Sparkles size={14} />Convert to project</button>}
          </div>
          <div className="row"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={mut.isPending}>Save</button></div>
        </div>
      </form>
    </Dialog>
  );
}
