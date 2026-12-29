// First steps for a new journal: touch the parts of your life so each takes its colour, write three things, see the day.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Image } from 'lucide-react';
import { PageHead } from '../../components/Shell';
import { useToast } from '../../components/ui';
import { useProfile, useSaveTask } from '../../lib/data';
import { todayKey } from '../../lib/dates';
import { usePrefsWriter } from '../../lib/ui';
import type { Renk } from '../pal';
import { Akis } from '../parts';
import { play } from '../sound';
import { RENK_AD } from './Look';

export default function WelcomePage() {
  const ui = useProfile().data?.ui_prefs, write = usePrefsWriter(), save = useSaveTask(), nav = useNavigate(), toast = useToast(), [step, setStep] = useState(0), [on, setOn] = useState<Renk[] | null>(null), [t, setT] = useState(['', '', '']), [busy, setBusy] = useState(false), sel = on ?? (ui?.areas as Renk[] | undefined) ?? [];
  const flip = (k: Renk) => { play('paint'); setOn(sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k]); };
  async function next() { if (!step) { write((u) => ({ ...u, areas: sel })); play('page'); return setStep(1); } setBusy(true); try { for (const x of t.map((y) => y.trim()).filter(Boolean)) await save.mutateAsync({ title: x, due_date: todayKey() }); write((u) => ({ ...u, welcomed: true })); play('complete'); nav('/'); } catch (x) { toast.fail(x); setBusy(false); } }
  return (
    <>
      <PageHead title={step ? 'What’s on your mind?' : 'What is in your life?'} sub={step ? 'Three small things are enough. Your first stroke starts here.' : 'Touch them, each one takes its own colour. You can change it later.'} />
      <div className="tanis">{step === 0 ? RENK_AD.map(([k, l], i) => <button key={k} type="button" className="tanis-s" data-g="row" data-r={sel.includes(k) ? k : undefined} aria-pressed={sel.includes(k)} data-snd="none" onClick={() => flip(k)}><b>{l}</b><Akis key={`${k}${sel.includes(k)}`} pal={[k, k]} v={sel.includes(k) ? 1 : 0} glass={false} t={15} amp={5} seed={i * 4 + 1} /></button>) : t.map((v, i) => <div key={i} className="tanis-s" data-g="row"><b className="no-i18n">{i + 1}</b><input className="tek" value={v} aria-label={`Thing ${i + 1}`} autoFocus={!i} placeholder={['Send the photos', 'Walk for ten minutes', 'Call someone you love'][i]} onChange={(e) => setT(t.map((y, j) => (j === i ? e.target.value : y)))} /></div>)}</div>
      <div className="row tanis-a"><Link className="btn btn-glass" to="/settings/look"><Image size={15} />Your picture and background</Link><button type="button" className="btn krom" disabled={busy} onClick={() => void next()}>{step ? <Check size={16} /> : <ArrowRight size={16} />}{step ? 'Open the journal' : 'Continue'}</button></div>
    </>
  );
}
