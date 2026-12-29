import { installSounds } from './su19/sound';
import { installDokun } from './su19/dokun';
import { StrictMode, Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initTelemetry, setTelemetryUser, trackScreen } from './lib/telemetry';
import { supabase } from './lib/supabase';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { idbPersister } from './lib/offline';
import './styles/layout.css';
import './styles/print.css';
import './su19/su19.css';
import { installEngine, setPageRenk } from './su19/engine';
import { World } from './su19/book';
import { installKeyboard } from './su19/klavye';
import { installMics, KonusHost } from './su19/konus';
import { KayitHost } from './su19/ses/SesKaydi';
import { bolumOf } from './su19/pal';
import { installPageTurn } from './su19/turn';
installEngine();
installPageTurn();
installSounds();
installDokun();
import { queryClient, useRealtime, useSession } from './lib/data';
import { ToastProvider } from './components/ui';
import { EditorProvider } from './components/Editors';
import { Shell } from './components/Shell';
import { Tips } from './components/Tips';
import Login from './pages/Login';
import Home from './pages/Home';
const CalendarPage = lazy(() => import('./pages/Calendar'));
const DayPage = lazy(() => import('./pages/Day'));
const TasksPage = lazy(() => import('./pages/Tasks'));
const ProjectsPage = lazy(() => import('./pages/Projects'));
const FilesPage = lazy(() => import('./pages/Files'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const SocialPage = lazy(() => import('./pages/Social'));
const ContactsPage = lazy(() => import('./pages/Contacts'));
const IdeasPage = lazy(() => import('./pages/Ideas'));
const LegalPage = lazy(() => import('./pages/Legal'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
import { applySimple } from './lib/prefs';
import { startAutoIcons } from './lib/autoIcons';
import { startI18n } from './lib/i18n';
import { bootBackground } from './crystal/look';
applySimple();
installKeyboard(); installMics();
startAutoIcons();
startI18n();
void bootBackground();
const NftCollectionsPage = lazy(() => import('./pages/NftCollections'));
const ProjectWorkspace = lazy(() => import('./pages/project/Workspace'));
const OpportunitiesPage = lazy(() => import('./pages/Opportunities'));
const CommonGallery = lazy(() => import('./pages/Gallery'));
const PagesPage = lazy(() => import('./pages/Pages'));
const LookPage = lazy(() => import('./su19/pages/Look'));
const WelcomePage = lazy(() => import('./su19/pages/Welcome'));
const InboxPage = lazy(() => import('./pages/Inbox'));
const ArtworksPage = lazy(() => import('./pages/Artworks'));
const CertificatePage = lazy(() => import('./pages/Print').then((m) => ({ default: m.CertificatePage })));
const KitPrintPage = lazy(() => import('./pages/Print').then((m) => ({ default: m.KitPrintPage })));
const PriceListPage = lazy(() => import('./pages/Print').then((m) => ({ default: m.PriceListPage })));
const KitPage = lazy(() => import('./pages/Kit'));
const TagsPage = lazy(() => import('./pages/Tags'));
const PagePrint = lazy(() => import('./pages/PagePrint'));
const SummaryPage = lazy(() => import('./pages/Summary'));
const TemplatesPage = lazy(() => import('./pages/Library').then((m) => ({ default: m.TemplatesPage })));
const TrashPage = lazy(() => import('./pages/Library').then((m) => ({ default: m.TrashPage })));
const FocusPage = lazy(() => import('./su19/pages/Focus'));
const HabitsPage = lazy(() => import('./su19/pages/Habits'));
const EveningPage = lazy(() => import('./su19/pages/Evening'));
const MemoriesPage = lazy(() => import('./su19/pages/Memories'));
const JournalPage = lazy(() => import('./su19/pages/Journal'));
import { todayKey } from './lib/dates';
import { CAL } from './lib/defs';
import { LegacyRedirect } from './lib/legacyRoutes';
function CalendarDefault() { return <Navigate to={`/calendar/${CAL.view}`} replace />; }

/** the notebook behind everything, in the colour of the page you are on */
function Notebook() {
  const loc = useLocation(); const { renk } = bolumOf(loc.pathname);
  useLayoutEffect(() => { document.documentElement.dataset.renk = renk; setPageRenk(renk); }, [renk]);
  return <World renk={renk} />;
}

const opening = <div className="auth"><span className="cr-loading">Opening the journal…</span></div>;
function App() {
  const session = useSession();
  const loc = useLocation();
  const nav = useNavigate();
  // the "choose a new password" email opens the app signed in for recovery
  const [recovery, setRecovery] = useState(() => /type=recovery/.test(window.location.hash) || window.location.pathname.endsWith('/reset-password'));
  useEffect(() => { const { data } = supabase.auth.onAuthStateChange((e) => { if (e === 'PASSWORD_RECOVERY') setRecovery(true); }); return () => data.subscription.unsubscribe(); }, []);
  useRealtime(!!session);
  useEffect(() => { if (session !== undefined) setTelemetryUser(session?.user.id ?? null); }, [session]);
  useEffect(() => { trackScreen(loc.pathname); }, [loc.pathname]);
  // Privacy Policy and Terms open for everyone, signed in or not (store listings link to them)
  if (/\/(privacy|terms)\/?$/.test(loc.pathname)) return <Suspense fallback={opening}><LegalPage /></Suspense>;
  if (session === undefined) return opening;
  if (!session || (import.meta.env.DEV && location.search === '?kapi')) return <Login />;
  if (recovery) return <Suspense fallback={opening}><ResetPassword onDone={() => { setRecovery(false); nav('/', { replace: true }); }} /></Suspense>;
  return (
    <EditorProvider>
      <KayitHost uid={session.user.id} />
      <Suspense fallback={<div className="auth"><span className="cr-loading">Opening the journal…</span></div>}>
      <Routes>
        <Route path="print/certificate/:id" element={<CertificatePage />} />
        <Route path="print/price-list" element={<PriceListPage />} />
        <Route path="print/kit/:id" element={<KitPrintPage />} />
        <Route path="print/page/:id" element={<PagePrint />} />
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="calendar" element={<CalendarDefault />} />
          <Route path="calendar/:view/:date?" element={<CalendarPage />} />
          <Route path="day" element={<Navigate to={`/day/${todayKey()}`} replace />} />
          <Route path="day/:date" element={<DayPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:slug/:tab?/:sub?" element={<ProjectWorkspace />} />
          <Route path="social" element={<SocialPage />} />
          <Route path="opportunities/:id?" element={<OpportunitiesPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="collections" element={<NftCollectionsPage />} />
          <Route path="collections/:slug" element={<NftCollectionsPage />} />
          <Route path="pages/:id?" element={<PagesPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="artworks/:id?" element={<ArtworksPage />} />
          <Route path="kit" element={<KitPage />} />
          <Route path="tags/:id?" element={<TagsPage />} />
          <Route path="gallery" element={<CommonGallery />} />
          <Route path="files" element={<FilesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/look" element={<LookPage />} />
          <Route path="welcome" element={<WelcomePage />} />
          <Route path="templates" element={<TemplatesPage />} />
          <Route path="trash" element={<TrashPage />} />
          <Route path="focus" element={<FocusPage />} />
          <Route path="habits" element={<HabitsPage />} />
          <Route path="evening" element={<EveningPage />} />
          <Route path="memories" element={<MemoriesPage />} />
          <Route path="journal/:date?" element={<JournalPage />} />
          <Route path="summary/:period?" element={<SummaryPage />} />
          <Route path="*" element={<LegacyRedirect />} />
        </Route>
      </Routes>
      </Suspense>
    </EditorProvider>
  );
}

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined));

initTelemetry();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister: idbPersister(), maxAge: 7 * 24 * 3600_000, buster: 'v1',
      dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && !['signed', 'search', 'weather', 'backups', 'look', 'bg-gallery'].includes(String(q.queryKey[0])) } }}>
      <ToastProvider>
        <KonusHost />
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Notebook />
          <Tips />
          <ErrorBoundary><App /></ErrorBoundary>
        </BrowserRouter>
      </ToastProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
);
