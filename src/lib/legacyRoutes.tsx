// Old Turkish addresses (from the shared database: reminders, social and test notifications written by the
// Turkish app's edge functions, old bookmarks) → the matching English route. Anything unknown goes home.
import { Navigate, useLocation } from 'react-router-dom';

const SEG: Record<string, string> = {
  gun: 'day', takvim: 'calendar', gorevler: 'tasks', projeler: 'projects', sosyal: 'social', firsatlar: 'opportunities',
  kisiler: 'contacts', fikirler: 'ideas', koleksiyonlar: 'collections', sayfalar: 'pages', gelen: 'inbox', 'gelen-kutusu': 'inbox',
  eserler: 'artworks', kit: 'kit', etiketler: 'tags', galeri: 'gallery', dosyalar: 'files', ayarlar: 'settings', ozet: 'summary',
};
const TAB: Record<string, string> = {
  genel: 'overview', gorevler: 'tasks', galeri: 'gallery', sayfalar: 'pages', notlar: 'notes', zaman: 'timeline',
  'zaman-cizelgesi': 'timeline', sosyal: 'social', firsatlar: 'opportunities', kisiler: 'contacts',
};
const PARAM: Record<string, string> = { icerik: 'content' };

export function legacyPath(pathname: string, search: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  const first = parts[0] ? SEG[parts[0]] : undefined;
  if (!first) return null;
  let rest = parts.slice(1);
  if (first === 'calendar') rest = []; // Turkish view names differ; open the default calendar view
  if (first === 'projects' && rest[1]) rest = [rest[0], TAB[rest[1]] ?? rest[1], ...rest.slice(2)];
  const q = new URLSearchParams(search);
  const out = new URLSearchParams();
  q.forEach((v, k) => out.set(PARAM[k] ?? k, v));
  const qs = out.toString();
  return `/${[first, ...rest].join('/')}${qs ? `?${qs}` : ''}`;
}

export function LegacyRedirect() {
  const { pathname, search } = useLocation();
  return <Navigate to={legacyPath(pathname, search) ?? '/'} replace />;
}
