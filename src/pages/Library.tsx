// Templates and Trash as their own pages (Settings group in the menu). Same components as in Settings.
import { PageHead } from '../components/Shell';
import { TemplateSettings } from './settings/Templates';
import { TrashSettings } from './settings/Trash';

export function TemplatesPage() { return <><PageHead title="Templates" /><div className="tek-sayfa"><TemplateSettings /></div></>; }
export function TrashPage() { return <><PageHead title="Trash" /><div className="tek-sayfa"><TrashSettings /></div></>; }
