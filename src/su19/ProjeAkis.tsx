// Projects as cards: a picture of its own, how far it has come as one painted stroke, the next step in words.
import { useNavigate } from 'react-router-dom';
import type { FileRec, Project, ProjectProgress } from '../lib/types';
import { useTasks } from '../lib/data';
import { daysBetween, formatShort, todayKey } from '../lib/dates';
import { Thumb } from '../pages/project/Gallery';
import { RecordMenu } from '../components/RecordMenu';
import { Akis, Tablo } from './parts';
import { nearRenk, type Renk } from './pal';
import { PICS } from './signs';

const PAIR: Record<Renk, Renk> = { atolye: 'ogren', is: 'insan', ev: 'beden', ogren: 'is', insan: 'is', beden: 'ev', gul: 'ogren', krom: 'atolye', gece: 'atolye' };
export const pairOf = (r: Renk) => PAIR[r];
const RENKLER: Renk[] = ['atolye', 'ogren', 'insan', 'beden', 'is', 'ev'];
/** a project without a cover gets its own painting; which one comes from the project itself, so it always keeps it */
export function ProjeResmi({ id, w = 160, h = 140 }: { id: string; w?: number; h?: number }) {
  let n = 0; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  n ^= n >>> 16; n = Math.imul(n, 0x45d9f3b) >>> 0; n = (n ^ (n >>> 15)) >>> 0;
  const mix = RENKLER.map((_, i) => ((n >> (i * 3)) & 7) / 7 + 0.05);
  return <Tablo kind={PICS[n % PICS.length]} night={((n >>> 3) & 3) !== 1} seed={(n >>> 5) % 60} n={16} mix={mix} w={w} h={h} style={{ position: 'absolute', inset: 0 }} />;
}
export function ProjeAkis({ list, progress, coverOf }: { list: Project[]; progress?: Map<string, ProjectProgress>; coverOf: (p: Project) => FileRec | undefined }) {
  const nav = useNavigate(), tasks = useTasks().data ?? [], today = todayKey();
  return (
    <div className="pakis">
      {list.map((p) => {
        const pr = progress?.get(p.id), v = (pr?.progress ?? 0) / 100, r = nearRenk(p.color), left = p.target_date ? daysBetween(today, p.target_date) : null, cover = coverOf(p);
        const next = tasks.filter((t) => t.project_id === p.id && t.status !== 'done' && t.status !== 'cancelled').sort((x, y) => (x.due_date ?? '9').localeCompare(y.due_date ?? '9'))[0];
        return (
          <div key={p.id} className="glass panel pakis-s" data-r={r} role="button" tabIndex={0} onClick={() => nav(`/projects/${p.slug}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/projects/${p.slug}`)}>
            <span className="cerceve" data-g={cover ? 'frame' : 'none'}>{cover ? <Thumb file={cover} /> : <ProjeResmi id={p.id} />}</span>
            <div className="pakis-b">
              <h3 className="no-i18n">{p.title}</h3>
              <p className="pakis-d">{p.status === 'completed' ? <b className="ink">Completed</b> : left != null ? <b className="ink">{left >= 0 ? `${left} days left` : `${-left} days overdue`}</b> : null}{pr?.total_tasks ? <span>{`${pr.done_tasks} / ${pr.total_tasks}`}</span> : !next && p.status !== 'completed' && left == null ? <span>Not started yet</span> : null}</p>
              {v > 0.01 && <Akis pal={[r, r, PAIR[r]]} v={v} t={7} amp={2} glass={false} seed={p.title.length} label={`${p.title}: ${Math.round(v * 100)}%`} />}
              {next && <p className="pakis-n">Next: <span className="no-i18n">{next.title}</span>{next.due_date && <>, <span>{formatShort(next.due_date)}</span></>}</p>}
            </div>
            <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><RecordMenu kind="project" id={p.id} title={p.title} icon={p.icon} href={`/projects/${p.slug}`} variant="icon" /></span>
          </div>
        );
      })}
    </div>
  );
}
