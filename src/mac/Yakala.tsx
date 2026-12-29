// "What's on your mind?" on the desktop as the owner chose it (25 Dec 2026): cubes of crystal shoot out of a deep room, over its chrome frame.
// Ready painted pictures (Su19/docs/widget-denemeleri: sahne4.js, yap4.py) with her fixed colours. Talk and Write open a calm dark pane in the same room;
// Draw and Tasks open the journal. The words of the picture are their own picture, one for each language.
import { useEffect, useRef, useState } from 'react';
import { Check, Mic, Square, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useDil } from '../su19/dil';
import { placeThought, whereTo } from '../su19/catch';
import { Dinleyici, micSorun, sonDil, type Rec } from '../su19/dinle';
import { mik } from '../su19/mikrofon';
import { play } from '../su19/sound';
import { SesDugme, yeniFikir } from '../su19/ses/SesKaydi';
import { useContacts, useProjects } from '../lib/data';
import { addDays, formatShort, todayKey } from '../lib/dates';
import { parseDateText } from '../lib/dateParse';
import oda from './kup/kup-mac.webp';
import bos from './kup/kup-mac-bos.webp';
import yaziEn from './kup/kup-mac-en.webp';
import yaziTr from './kup/kup-mac-tr.webp';
import yer from './kup/yer.json';
import './yakala.css';

type Post = (m: { t: string; [k: string]: unknown }) => void;
/** her voice becomes writing inside the tool; press again to stop */
function useSoyle(done: (t: string) => void, hata: (m: string) => void) {
  const [on, setOn] = useState(false), [heard, setHeard] = useState(''), rec = useRef<Rec | null>(null), f = useRef(done), h = useRef(hata); f.current = done; h.current = hata;
  useEffect(() => () => rec.current?.stop(), []);
  const bitir = () => rec.current?.stop();
  const basla = () => {
    if (rec.current) return bitir(); if (!Dinleyici || mik.kayit) return; const r = new Dinleyici(); let son = ''; rec.current = r; r.lang = sonDil(); r.interimResults = r.continuous = true;
    r.onresult = (e) => { son = Array.from({ length: e.results.length }, (_, i) => e.results[i][0].transcript.trim()).filter(Boolean).join(' '); setHeard(son); };
    r.onerror = (e) => { const m = micSorun(e); if (m) h.current(m); }; r.onend = () => { if (rec.current !== r) return; rec.current = null; setOn(false); setHeard(''); if (son) f.current(son); };
    dispatchEvent(new Event('su-mik')); setHeard(''); setOn(true); r.start();
  };
  return { on, heard, basla, bitir };
}

export function Yakala({ post, kisayol }: { post: Post; kisayol: string }) {
  const qc = useQueryClient(), L = useDil(), projects = useProjects(), contacts = useContacts(), [v, setV] = useState(''), [acik, setAcik] = useState(false), [st, setSt] = useState<'' | 'busy' | 'ok' | 'err'>(''), [sorun, setSorun] = useState(''), k = whereTo(v), d = parseDateText(v), today = todayKey(), alan = useRef<HTMLTextAreaElement>(null);
  const soyle = useSoyle((t) => { setV((o) => (o.trim() ? `${o.trimEnd()} ${t}` : t)); setSt(''); setTimeout(() => alan.current?.focus(), 30); }, setSorun), yaz = acik || !!v.trim() || soyle.on || !!st;
  const ac = () => { setAcik(true); setSorun(''); setTimeout(() => alan.current?.focus(), 30); };
  useEffect(() => { const f = () => { ac(); play('open'); }; addEventListener('su-yaz', f); return () => removeEventListener('su-yaz', f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // left without a word, the cubes come back
  useEffect(() => { if (!acik || v.trim() || soyle.on || st) return; const f = () => setAcik(false); addEventListener('blur', f); return () => removeEventListener('blur', f); }, [acik, v, soyle.on, st]);
  async function save() { const t = v.trim(); if (!t || st === 'busy') return; setSt('busy'); try { await placeThought(t, k, projects.data ?? [], contacts.data ?? []); setV(''); setSt('ok'); play('drop'); void qc.invalidateQueries(); post({ t: 'kaydedildi' }); setTimeout(() => { setSt(''); setAcik(false); }, 2200); } catch { setSt('err'); play('error'); } }
  const kapat = () => { if (soyle.on) return soyle.bitir(); if (st === 'busy') return; setV(''); setSt(''); setSorun(''); setAcik(false); post({ t: 'birak' }); };
  const ne: [string, () => void][] = [[L('Talk', 'Konuş'), () => { ac(); soyle.basla(); }], [L('Write', 'Yaz'), ac], [L('Draw', 'Çiz'), () => post({ t: 'defter', p: '/journal?draw=1' })], [L('Tasks', 'İşler'), () => post({ t: 'defter', p: '/tasks' })]];
  return <section className={`pn kup${yaz ? ' yaz' : ''}`}>
    <img className="kup-r" src={bos} alt="" draggable={false} /><img className="kup-r kup-k" src={oda} alt="" draggable={false} /><img className="kup-r kup-k" src={L(yaziEn, yaziTr)} alt="" draggable={false} />
    {!yaz && <><button type="button" className="kup-bas" aria-label={L('What’s on your mind?', 'Aklında ne var?')} onClick={ac} />
      {ne.map(([ad, f], i) => <button key={ad} type="button" className="kup-d" aria-label={ad} style={{ clipPath: `polygon(${yer[2][i].map(([x, y]) => `${x}px ${y}px`).join()})` }} onClick={f}><img src={oda} alt="" draggable={false} /></button>)}</>}
    {!yaz && <SesDugme hedef={() => yeniFikir()} className="kup-ses" boy={17} />}
    {yaz && <div className="kup-y">
      {soyle.on ? <p className="kup-duy no-i18n" role="status">{[v.trim(), soyle.heard].filter(Boolean).join(' ') || L('I am listening…', 'Seni dinliyorum…')}</p>
        : <textarea ref={alan} className="no-mik" value={v} placeholder="What’s on your mind?" aria-label="What’s on your mind?" onChange={(e) => { setV(e.target.value); setSt(''); setSorun(''); setAcik(true); }} onKeyDown={(e) => { if (e.key === 'Escape') kapat(); if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void save(); } }} />}
      <div className="kup-alt"><div className="ar-yer">{st === 'ok' ? <><Check size={17} />In its place</> : st === 'err' ? <span>It could not be saved. Your words are still here.</span> : sorun ? <span className="kup-so">{sorun}</span> : v.trim() && !soyle.on ? <><i className="kup-n" data-k={k} /><span className="no-i18n">{k === 'idea' ? L('Ideas', 'Fikirler') : k === 'journal' ? L('Today’s journal', 'Bugünün günlüğü') : `${L('Tasks', 'İşler')}, ${!d || d.day === today ? L('today', 'bugün') : d.day === addDays(today, 1) ? L('tomorrow', 'yarın') : formatShort(d.day)}${d?.time ? ` ${d.time.replace(':', '.')}` : ''}`} ↵</span></> : <span className="kup-ip no-i18n">{soyle.on ? '' : `${L('Enter keeps it', 'Enter saklar')}  ·  ${kisayol}`}</span>}</div>
        {!!Dinleyici && <button type="button" className="kup-ses" data-on={soyle.on || undefined} data-snd="none" aria-label={soyle.on ? L('Stop', 'Dur') : L('Talk', 'Konuş')} title={soyle.on ? L('Stop', 'Dur') : L('Talk', 'Konuş')} onClick={soyle.basla}>{soyle.on ? <Square size={14} fill="currentColor" /> : <Mic size={17} />}</button>}
        {!v.trim() && !soyle.on && <SesDugme hedef={() => yeniFikir()} className="kup-ses" boy={17} />}
        <button type="button" className="kup-ses" aria-label={L('Close', 'Kapat')} title={L('Close', 'Kapat')} onClick={kapat}><X size={17} /></button></div></div>}
  </section>;
}
