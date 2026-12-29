// Her liste ekranında "Klasik / Veritabanı" geçişi (tercih profiles.ui_prefs.view içinde, cihazlar arası).
import type { ReactNode } from 'react';
import { LayoutList, Table2 } from 'lucide-react';
import { PageHead } from '../Shell';
import { useListPrefs } from '../../lib/listSort';
import type { EntityType } from '../../lib/props';
import { DatabaseView } from './Database';

export function useDbMode(key: string): [boolean, () => void] {
  const lp = useListPrefs<'classic' | 'db'>(`db:${key}`, 'date', 'classic');
  return [lp.view === 'db', () => lp.setView(lp.view === 'db' ? 'classic' : 'db')];
}

export function DbToggle({ on, toggle }: { on: boolean; toggle: () => void }) {
  return on
    ? <button type="button" className="btn btn-glass" onClick={toggle} title="Back to the classic screen"><LayoutList size={15} />Classic</button>
    : <button type="button" className="btn btn-glass" onClick={toggle} title="Table, board, calendar and gallery views with your own properties"><Table2 size={15} />Database</button>;
}

export function DbPage({ title, entity, toggle, children }: { title: string; entity: EntityType; toggle: () => void; children?: ReactNode }) {
  return (
    <>
      <PageHead title={title}>{children}<DbToggle on toggle={toggle} /></PageHead>
      <DatabaseView entity={entity} />
    </>
  );
}
