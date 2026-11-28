// Templates and Trash as their own pages (Settings group in the menu). Same components as in Settings.
import { TemplateSettings } from './settings/Templates';
import { TrashSettings } from './settings/Trash';

export function TemplatesPage() { return <TemplateSettings />; }
export function TrashPage() { return <TrashSettings />; }
