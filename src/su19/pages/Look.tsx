// Settings in the new look: her colours, the rhythm of the day, sound, how reminders sound, her data. And "/settings/look": profile picture and background.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarDays, Camera, Check, Download, FolderOpen, Image, LayoutGrid, Pencil, RotateCcw, UserRound, Wand2 } from 'lucide-react';
import { PageHead } from '../../components/Shell';
import { LangToggle } from '../../components/LangToggle';
import { Dialog, Switch, useToast } from '../../components/ui';
import { useLookGallery, useLookUpload, useLookUrl, useSiyah } from '../../crystal/look';
import { useArtworks } from '../../lib/artworks';
import { useFiles, useProfile, useSignedUrl } from '../../lib/data';
import { getPref, setPref } from '../../lib/prefs';
import { usePrefsWriter } from '../../lib/ui';
import type { FileRec } from '../../lib/types';
import type { Renk } from '../pal';
import { Akis } from '../parts';
import { ambient, applyVolume, play } from '../sound';

export const RENK_AD: [Renk, string][] = [['atolye', 'Art'], ['is', 'Work'], ['beden', 'My body'], ['insan', 'People I love'], ['ev', 'Home life'], ['ogren', 'Learning']];

function SoundRow() {
  const [on, setOn] = useState(() => getPref('sound', '1') !== '0'), [vol, setVol] = useState(() => Number(getPref('vol', '60')) || 0);
  return <div className="ayar-s" data-g="row"><span><b>Sound</b><small>Paper, brush, water and glass</small></span><input type="range" className="ses" min={0} max={100} step={5} value={vol} disabled={!on} aria-label="Volume" onChange={(e) => { const v = Number(e.target.value); setVol(v); setPref('vol', String(v)); applyVolume(); }} onPointerUp={() => play('drop')} onKeyUp={() => play('drop')} /><Switch checked={on} label="Sound" onChange={(v) => { setPref('sound', v ? '1' : '0'); setOn(v); if (v) play('complete'); else ambient('none'); }} /></div>;
}

/** the picture behind the notebook, first thing in the settings */
function Duvar() {
  const ui = useProfile().data?.ui_prefs, write = usePrefsWriter(), upload = useLookUpload(), toast = useToast(), bs = useLookGallery('bg'), [pick, setPick] = useState(false), [busy, setBusy] = useState(false), [n, setN] = useState(7), fb = useRef<HTMLInputElement>(null), list = bs.data ?? [], [duz, setDuz] = useSiyah(), cur = duz ? 'duz' : ui?.bg ?? null;
  const use = (path: string | null) => { setDuz(false); if ((ui?.bg ?? null) === path) return; write((u) => ({ ...u, bg: path, bg_history: path ? [path, ...(u.bg_history ?? []).filter((x) => x !== path)].slice(0, 200) : u.bg_history })); play('paint'); };
  async function put(f: File | null | undefined) { if (!f) return; if (!f.type.startsWith('image/')) return toast.fail(new Error('Please choose an image')); setPick(false); setBusy(true); try { await upload('bg', f); setDuz(false); play('complete'); toast.ok('Your background changed'); } catch (x) { toast.fail(x); } finally { setBusy(false); } }
  return <section className="glass panel duvar" id="wallpaper"><div className="panel-head"><h2>Wallpaper</h2></div>
    <div className="zemin"><button type="button" className={duz ? 'on' : ''} aria-pressed={duz} onClick={() => { setDuz(true); play('paint'); }}><span className="cer duz" data-g="frame" /><b>Plain black</b></button><button type="button" className={cur ? '' : 'on'} aria-pressed={!cur} onClick={() => use(null)}><span className="cer oz" data-g="frame" /><b>The journal’s own sky</b></button>{list.slice(0, n).map((b) => <button key={b.path} type="button" className={cur === b.path ? 'on' : ''} aria-pressed={cur === b.path} aria-label="Use this background" onClick={() => use(b.path)}><span className="cer" data-g="frame"><img src={b.url} alt="" loading="lazy" /></span>{cur === b.path && <b>Now</b>}</button>)}</div>
    <div className="row"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => setPick(true)}><Image size={16} />Choose from my gallery</button><button type="button" className="btn krom" disabled={busy} onClick={() => fb.current?.click()}><FolderOpen size={16} />Upload from this device</button>{list.length > n && <button type="button" className="btn btn-glass" onClick={() => setN(n + 12)}><LayoutGrid size={15} />Show more</button>}</div>
    <input ref={fb} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void put(f); }} />{pick && <PickPicture onClose={() => setPick(false)} onPick={(f) => void put(f)} />}</section>;
}

export function DesignSettings({ onExport, exporting, exportUrl }: { onExport: () => void; exporting: boolean; exportUrl: string }) {
  const ui = useProfile().data?.ui_prefs, write = usePrefsWriter(), ava = useLookUrl('avatar'), r = ui?.rhythm ?? {}, [still, setStill] = useState(() => getPref('simple', '0') === '1');
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const time = (k: 'start' | 'end', d: string) => <input type="time" className="input saat-g" value={r[k] ?? d} aria-label={k === 'start' ? 'When does your day start?' : 'Evening signature'} onChange={(e) => e.target.value && write((u) => ({ ...u, rhythm: { ...(u.rhythm ?? {}), [k]: e.target.value } }))} />;
  return (
    <><Duvar /><div className="ayar">
      <div className="sutun">
        <section className="glass panel"><div className="panel-head"><h2>Your colours</h2><button type="button" className="btn btn-glass btn-sm" onClick={() => go('names')}><Pencil size={13} />Change names</button></div>
          <div className="renkler">{RENK_AD.map(([k, l], i) => <div key={k}><Akis pal={[k, k]} t={14} amp={4} seed={i * 3 + 2} v={1} glass={false} /><b>{l}</b></div>)}</div></section>
        <section className="glass panel"><div className="panel-head"><h2>Rhythm of the day</h2></div><div className="ayar-l">
          <div className="ayar-s" data-g="row"><span><b>When does your day start?</b><small>The brush sets off at this hour</small></span>{time('start', '08:00')}</div>
          <div className="ayar-s" data-g="row"><span><b>Evening signature</b><small>A reminder to close the day</small></span>{time('end', '21:30')}</div>
          <SoundRow />
          <div className="ayar-s" data-g="row"><span><b>Moving paint</b><small>Turn it off to rest your eyes or save battery</small></span><Switch checked={!still} label="Moving paint" onChange={(v) => { setStill(!v); setPref('simple', v ? '0' : '1'); document.documentElement.classList.toggle('simple', !v); write((u) => ({ ...u, look: { ...(u.look ?? {}), effects: v ? 'high' : 'simple' } })); }} /></div>
          <div className="ayar-s" data-g="row"><span><b>Language</b><small>Yours stays as you wrote it</small></span><LangToggle /></div>
        </div></section>
      </div>
      <div className="sutun">
        <section className="glass panel ayar-p"><span className="madalya" data-g="medal" data-fill="3">{ava && <img src={ava} alt="" />}</span><span><b>Your profile and background</b><small>Pick any picture you like from your gallery</small></span><Link className="btn krom" to="/settings/look"><Image size={16} />Change</Link></section>
        <section className="glass panel"><div className="panel-head"><h2>This is how reminders look</h2><button type="button" className="btn btn-glass btn-sm" onClick={() => go('notifications')}><Bell size={13} />Settings</button></div><div className="ayar-l">
          <div className="ayar-n" data-g="row" data-r="is"><b>Your brush is still wet</b><small>The framer closes at 18:00, it takes five minutes.</small></div>
          <div className="ayar-n" data-g="row" data-r="beden"><b>We haven’t met for three days, that’s fine</b><small>The empty space became breath in the picture. Carry on from here.</small></div></div></section>
        <section className="glass panel"><div className="panel-head"><h2>Your data is yours</h2></div><div className="ayar-l">
          <div className="ayar-s" data-g="row"><span><b>Smart help</b><small>May read a journal page, only when you allow it</small></span><Switch checked={!!ui?.ai?.read} label="Smart help" onChange={(v) => write((u) => ({ ...u, ai: { ...(u.ai ?? {}), read: v } }))} /></div>
          <div className="ayar-s" data-g="row"><span><b>Download everything</b><small>All your writing and lists in one file</small></span>{exportUrl ? <a className="btn btn-primary btn-sm" href={exportUrl} download="su-journal.json"><Check size={14} />Save the file</a> : <button type="button" className="btn btn-glass btn-sm" disabled={exporting} onClick={onExport}><Download size={14} />{exporting ? 'Preparing…' : 'Download'}</button>}</div>
          <div className="ayar-s" data-g="row"><span><b>Connect your calendar</b><small>Google, Apple, Outlook</small></span><button type="button" className="btn btn-glass btn-sm" onClick={() => go('calendar')}><CalendarDays size={14} />Connect</button></div>
        </div><div className="row" style={{ marginTop: 14 }}><button type="button" className="btn btn-glass" onClick={() => go('account')}><UserRound size={15} />My account</button><Link className="btn btn-glass" to="/templates"><LayoutGrid size={15} />Templates</Link></div></section>
      </div>
    </div></>
  );
}

function PickImg({ f, onPick }: { f: FileRec; onPick: (url: string) => void }) { const u = useSignedUrl(f.storage_path); return <button type="button" className="sec-k" disabled={!u.data} title={f.title} onClick={() => u.data && onPick(u.data)}>{u.data && <img src={u.data} alt={f.title} loading="lazy" />}</button>; }
/** pick a picture that is already in the journal: her photos first, then her artworks */
function PickPicture({ onPick, onClose }: { onPick: (f: File) => void; onClose: () => void }) {
  const files = useFiles(), arts = useArtworks(), toast = useToast(), [busy, setBusy] = useState(false), [n, setN] = useState(24), imgs = (files.data ?? []).filter((f) => f.mime.startsWith('image/')), nft = (arts.data ?? []).filter((a) => a.nft_image && !a.file_id);
  const take = async (url: string) => { setBusy(true); try { const r = await fetch(url); if (!r.ok) throw new Error('This picture could not be opened.'); const b = await r.blob(); onPick(new File([b], 'secilen', { type: b.type || 'image/jpeg' })); } catch (x) { toast.fail(x); setBusy(false); } };
  return <Dialog title="Choose from my gallery" onClose={onClose}><div className={`secim${busy ? ' mesgul' : ''}`}>{imgs.slice(0, n).map((f) => <PickImg key={f.id} f={f} onPick={(u) => void take(u)} />)}{nft.slice(0, Math.max(0, n - imgs.length)).map((a) => <button key={a.id} type="button" className="sec-k" title={a.title} onClick={() => void take(a.nft_image!)}><img src={a.nft_image!} alt={a.title} loading="lazy" /></button>)}</div>{imgs.length + nft.length > n && <button type="button" className="btn btn-glass" onClick={() => setN(n + 24)}><LayoutGrid size={15} />Show more</button>}{!imgs.length && !nft.length && <p className="muted">There is no picture in your gallery yet.</p>}</Dialog>;
}
/** a photo straight from the camera; nothing is saved until she presses the button */
function TakePhoto({ onPick, onClose }: { onPick: (f: File) => void; onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null), [err, setErr] = useState(false);
  useEffect(() => { let st: MediaStream | null = null, off = false; navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user' } }).then((s) => { if (off) return s.getTracks().forEach((t) => t.stop()); st = s; v.current!.srcObject = s; void v.current!.play(); }).catch(() => setErr(true)); if (!navigator.mediaDevices) setErr(true); return () => { off = true; st?.getTracks().forEach((t) => t.stop()); }; }, []);
  const snap = () => { const e = v.current!, m = Math.min(e.videoWidth, e.videoHeight), c = document.createElement('canvas'); if (!m) return; c.width = c.height = 640; const x = c.getContext('2d')!; x.translate(640, 0); x.scale(-1, 1); x.drawImage(e, (e.videoWidth - m) / 2, (e.videoHeight - m) / 2, m, m, 0, 0, 640, 640); play('drop'); c.toBlob((b) => b && onPick(new File([b], 'foto.png', { type: 'image/png' })), 'image/png'); };
  return <Dialog title="Take a photo" onClose={onClose}>{err ? <p>The camera could not be opened. You can choose a photo from your computer instead.</p> : <><video ref={v} className="kamera" muted playsInline /><button type="button" className="btn btn-primary" onClick={snap}><Camera size={16} />Take it</button></>}</Dialog>;
}

export default function LookPage() {
  const p = useProfile().data, ui = p?.ui_prefs, write = usePrefsWriter(), upload = useLookUpload(), toast = useToast(), ava = useLookUrl('avatar'), as = useLookGallery('avatar'), bs = useLookGallery('bg');
  const [pick, setPick] = useState<'avatar' | 'bg' | null>(null), [cam, setCam] = useState(false), [busy, setBusy] = useState(false), [all, setAll] = useState(false), fa = useRef<HTMLInputElement>(null), fb = useRef<HTMLInputElement>(null);
  async function put(kind: 'avatar' | 'bg', f: File | null | undefined) { if (!f) return; if (!f.type.startsWith('image/')) return toast.fail(new Error('Please choose an image')); setPick(null); setCam(false); setBusy(true); try { await upload(kind, f); play('complete'); toast.ok(kind === 'avatar' ? 'Your new picture is in its frame' : 'Your background changed'); } catch (x) { toast.fail(x); } finally { setBusy(false); } }
  const [duz, setDuz] = useSiyah();
  const use = (kind: 'avatar' | 'bg', path: string | null) => { if (kind === 'bg') setDuz(false); const hk = kind === 'bg' ? 'bg_history' : 'avatar_history'; write((u) => ({ ...u, [kind]: path, [hk]: path ? [path, ...(u[hk] ?? []).filter((x) => x !== path)].slice(0, 200) : u[hk] })); play('paint'); };
  const bgs = bs.data ?? [], cur = duz ? 'duz' : ui?.bg ?? null, show = all ? bgs : bgs.slice(0, 5);
  return (
    <>
      <PageHead title="Your profile and background" sub="Let the journal look like you. The moment you choose, every page changes."><Link className="btn btn-glass" to="/settings"><RotateCcw size={15} />Settings</Link></PageHead>
      <div className="gorunum">
        <section className="glass panel profil"><div className="panel-head"><h2>Profile picture</h2></div>
          <button type="button" className="madalya buyuk" data-g="medal" data-fill="3" aria-label="Change your picture" onClick={() => setPick('avatar')}>{ava && <img src={ava} alt="" />}</button>
          <b className="profil-ad no-i18n">{p?.display_name || 'SU’rreal'}</b>
          <div className="profil-e">{(as.data ?? []).slice(0, 10).map((a) => <button key={a.path} type="button" className={`madalya${ui?.avatar === a.path ? ' on' : ''}`} data-g="medal" aria-label="Use this profile photo" aria-pressed={ui?.avatar === a.path} onClick={() => use('avatar', a.path)}><img src={a.url} alt="" loading="lazy" /></button>)}</div>
          <button type="button" className="btn krom" disabled={busy} onClick={() => setPick('avatar')}><Image size={16} />Choose from my gallery</button>
          <div className="row"><button type="button" className="btn btn-glass" disabled={busy} onClick={() => fa.current?.click()}><FolderOpen size={15} />Upload</button><button type="button" className="btn btn-glass" disabled={busy} onClick={() => setCam(true)}><Camera size={15} />Take a photo</button></div>
          {ui?.avatar && <button type="button" className="btn btn-ghost btn-sm" onClick={() => use('avatar', null)}><UserRound size={14} />No picture</button>}
          <p className="small">Your picture lives in the corner of every page, in a chrome frame.</p></section>
        <section className="glass panel"><div className="panel-head"><h2>Background</h2></div>
          <div className="zemin"><button type="button" className={duz ? 'on' : ''} aria-pressed={duz} onClick={() => setDuz(true)}><span className="cer duz" data-g="frame" /><b>Plain black</b></button><button type="button" className={cur ? '' : 'on'} aria-pressed={!cur} onClick={() => use('bg', null)}><span className="cer oz" data-g="frame" /><b>The journal’s own sky</b></button>{show.map((b) => <button key={b.path} type="button" className={cur === b.path ? 'on' : ''} aria-pressed={cur === b.path} aria-label="Use this background" onClick={() => use('bg', b.path)}><span className="cer" data-g="frame"><img src={b.url} alt="" loading="lazy" /></span>{cur === b.path && <b>Now</b>}</button>)}</div>
          <div className="row"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => setPick('bg')}><Image size={16} />Choose from my gallery</button><button type="button" className="btn krom" disabled={busy} onClick={() => fb.current?.click()}><FolderOpen size={16} />Upload from this device</button><button type="button" className="btn btn-glass" onClick={() => use('bg', null)}><RotateCcw size={15} />Back to the first look</button>{bgs.length > 5 && <button type="button" className="btn btn-glass" onClick={() => setAll(!all)}><LayoutGrid size={15} />{all ? 'Show less' : 'All of them'}</button>}</div>
          <div className="ayar-n" data-g="row"><b><Wand2 size={15} /> The glass takes its colour from your picture</b><small>It stays sharp at the edges and softens inside the page. Your writing is always readable.</small></div></section>
      </div>
      <input ref={fa} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void put('avatar', f); }} /><input ref={fb} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void put('bg', f); }} />
      {pick && <PickPicture onClose={() => setPick(null)} onPick={(f) => void put(pick, f)} />}{cam && <TakePhoto onClose={() => setCam(false)} onPick={(f) => void put('avatar', f)} />}
    </>
  );
}
