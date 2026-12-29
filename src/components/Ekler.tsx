// Pictures and recordings that hang on a record (idea, task, event, note, contact, conversation): one button for each, the same everywhere.
import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ImagePlus, X } from 'lucide-react';
import { MediaPickerDialog, Thumb } from './Media';
import { Dialog, useToast } from './ui';
import { linkFile, unlinkFile, uploadFile, useFileLinks, useFiles } from '../lib/data';
import type { FileRec } from '../lib/types';
import { useYeniSesler } from '../su19/ses/SesKaydi';
import { Sesler } from '../su19/ses/SesCalar';
import type { EkTur } from '../su19/ses/depo';

/** pictures from the device are put in the gallery first; what is already there is used as it is */
export async function dosyalar(l: (File | FileRec)[]) { const out: FileRec[] = []; for (const f of l) out.push(f instanceof File ? (await uploadFile(f)).rec : f); return out; }

/** "Add picture": device, gallery, collections and projects in one window */
export function GorselDugme({ onPick, className = 'btn btn-glass btn-sm', boy = 15, yazi = true, ad = 'Add picture' }: { onPick: (f: FileRec[]) => void | Promise<void>; className?: string; boy?: number; yazi?: boolean; ad?: string }) {
  const [ac, setAc] = useState(false), qc = useQueryClient(), toast = useToast();
  const al = async (l: (File | FileRec)[]) => { try { await onPick(await dosyalar(l)); void qc.invalidateQueries({ queryKey: ['files'] }); } catch (x) { toast.fail(x); } };
  return <>
    <button type="button" data-ui className={`${className}${yazi ? '' : ' icon-btn'}`} aria-label={ad} title={ad} onClick={(e) => { e.stopPropagation(); setAc(true); }}><ImagePlus size={boy} />{yazi && <span>{ad}</span>}</button>
    {ac && <span onClick={(e) => e.stopPropagation()}><MediaPickerDialog mode="gallery" visualOnly onFiles={al} onPick={al} onClose={() => setAc(false)} /></span>}
  </>;
}

/** the pictures of a record; a touch shows one large */
export function Gorseller({ type, id, bekleyen, onSil }: { type: EkTur; id?: string; bekleyen?: FileRec[]; /** with it every picture can be taken off */ onSil?: (f: FileRec) => void }) {
  const files = useFiles().data, links = useFileLinks().data, [buyuk, setBuyuk] = useState<FileRec | null>(null);
  const l = useMemo(() => {
    const ids = new Set(id ? (links ?? []).filter((x) => x.entity_type === type && x.entity_id === id).map((x) => x.file_id) : []);
    return [...(files ?? []).filter((f) => ids.has(f.id) && /^(image|video)\//.test(f.mime)), ...(bekleyen ?? []).filter((f) => !ids.has(f.id))];
  }, [files, links, type, id, bekleyen]);
  if (!l.length) return null;
  return <div className="ekler" onClick={(e) => e.stopPropagation()}>
    {l.map((f) => <span key={f.id} className="ek-g"><button type="button" className="ek-r no-i18n" aria-label={f.title} onClick={() => setBuyuk(f)}><Thumb file={f} /></button>
      {onSil && <button type="button" className="ek-x" data-g="cam" aria-label="Take the picture off" title="Take the picture off" onClick={() => onSil(f)}><X size={14} /></button>}</span>)}
    {buyuk && <Dialog title={buyuk.title} onClose={() => setBuyuk(null)} wide><div className="ek-b"><Thumb file={buyuk} fit="contain" /></div></Dialog>}
  </div>;
}

/** Everything for an editor window: `alan` shows the buttons and what was added. A record that is not saved yet gets its things with `bagla`. */
export function useEkler(type: EkTur, id?: string) {
  const ses = useYeniSesler(type, id), [yeni, setYeni] = useState<FileRec[]>([]), son = useRef(yeni), qc = useQueryClient(), toast = useToast(); son.current = yeni;
  const tazele = () => qc.invalidateQueries({ queryKey: ['files'] });
  const ekle = async (l: FileRec[]) => { if (id) { for (const f of l) await linkFile(f.id, type, id); await tazele(); } else setYeni((o) => [...o, ...l.filter((f) => !o.some((x) => x.id === f.id))]); };
  const cikar = async (f: FileRec) => { if (!id) return setYeni((o) => o.filter((x) => x.id !== f.id)); try { await unlinkFile(f.id, type, id); await tazele(); toast.ok('The picture is still in the gallery', () => void ekle([f])); } catch (x) { toast.fail(x); } };
  return {
    var: ses.var || yeni.length > 0, sesVar: ses.var,
    alan: <div className="ses-alan"><div className="row"><GorselDugme onPick={ekle} />{ses.dugme}</div><Gorseller type={type} id={id} bekleyen={yeni} onSil={(f) => void cikar(f)} /><Sesler type={type} id={id} bekleyen={ses.liste} /></div>,
    /** the record now exists */
    bagla: async (kayit?: string) => { ses.bagla(kayit); const l = son.current; if (!kayit || !l.length) return; setYeni([]); try { for (const f of l) await linkFile(f.id, type, kayit); await tazele(); } catch (x) { toast.fail(x); } },
  };
}
