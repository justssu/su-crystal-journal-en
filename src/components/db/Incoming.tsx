// İlişki alanlarından gelen geri bağlantılar: bir sayfaya ya da projeye özel "ilişki" alanıyla bağlanan kayıtlar.
// Değerler satırların props sütunundan okunur (tek kayıt ilkesi: entity_links'e kopya yazılmaz, böylece hiç tutarsızlık olmaz).
import { useMemo, useState } from 'react';
import { ArrowUpLeft } from 'lucide-react';
import { ENTITIES, titleOf, useEntityRows, usePropDefs, type EntityType, type RelTarget, type Row } from '../../lib/props';
import { RecordPeek } from './dialogs';

export function useIncoming(target: RelTarget, id: string) {
  const defs = usePropDefs();
  const rel = useMemo(() => defs.data.filter((d) => d.kind === 'relation' && d.relation_to === target), [defs.data, target]);
  const need = new Set(rel.map((d) => d.entity_type));
  const src: Record<EntityType, Row[] | undefined> = {
    task: useEntityRows(need.has('task') ? 'task' : null).data, artwork: useEntityRows(need.has('artwork') ? 'artwork' : null).data,
    opportunity: useEntityRows(need.has('opportunity') ? 'opportunity' : null).data, contact: useEntityRows(need.has('contact') ? 'contact' : null).data,
    project: useEntityRows(need.has('project') ? 'project' : null).data, idea: useEntityRows(need.has('idea') ? 'idea' : null).data,
  };
  const out: { e: EntityType; field: string; row: Row }[] = [];
  const seen = new Set<string>();
  for (const d of rel) for (const r of src[d.entity_type] ?? []) {
    const v = r.props?.[d.id];
    if (Array.isArray(v) && v.includes(id) && !seen.has(`${d.entity_type}:${r.id}`)) { seen.add(`${d.entity_type}:${r.id}`); out.push({ e: d.entity_type, field: d.name, row: r }); }
  }
  return out;
}

/** Backlinks listesine eklenen öğeler (aynı .bl-item görünümü). */
export function IncomingItems({ target, id }: { target: RelTarget; id: string }) {
  const items = useIncoming(target, id);
  const [peek, setPeek] = useState<{ e: EntityType; id: string } | null>(null);
  if (!items.length) return null;
  return (
    <>
      {items.map(({ e, field, row }) => (
        <button type="button" key={`${e}:${row.id}`} className="bl-item" onClick={() => setPeek({ e, id: row.id })}>
          <ArrowUpLeft size={13} />{titleOf(e, row)}<small>{ENTITIES[e].label} · {field}</small>
        </button>
      ))}
      {peek && <RecordPeek entity={peek.e} id={peek.id} onClose={() => setPeek(null)} />}
    </>
  );
}
