import { CanvasLayer, ContextMenuLayer } from './FreeCanvas';
import { BoxOverlay, FreeControls, useFreeformEngine } from '../lib/freeform';
import { platform } from '../lib/platform';
import { Suspense, lazy, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PencilLine, Sun, Cloud, CloudRain, CloudSnow, CloudLightning, CloudFog, LogOut } from 'lucide-react';
import { useProfile } from '../lib/data';
import { currentCity } from '../lib/prefs';
import { supabase } from '../lib/supabase';
import { CreateSheet, DesktopNav, Dock, useRecent, NAV } from '../crystal/Nav';
import { GlassLayer, Sign } from '../su19/parts';
import { bolumOf } from '../su19/pal';
import { EditBar, EditModeProvider, EditToggle } from '../lib/layout';
import { CAL, applyCalendar, applyDefs, applyLook } from '../lib/defs';
import { playPageTurn } from '../su19/turn';
import { PageCorners } from '../crystal/PageCorners';
import { useApplyBackground, useLookUrl } from '../crystal/look';
import { NotificationBell } from './NotificationBell';
import { QuickSearch } from './QuickSearch';
import { OfflineBadge } from './OfflineBadge';
import { QuickLinks } from './QuickLinks';
import { SideTree } from './SideTree';
import { NewTemplateHost } from '../pages/settings/Templates';
import { ErrorBoundary } from './ErrorBoundary';



// Open-Meteo: anahtarsız, Bursa
const WMO: [number[], string, typeof Sun][] = [
  [[0, 1], 'Clear', Sun], [[2, 3], 'Partly cloudy', Cloud], [[45, 48], 'Foggy', CloudFog],
  [[51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82], 'Rainy', CloudRain],
  [[71, 73, 75, 77, 85, 86], 'Snowy', CloudSnow], [[95, 96, 99], 'Stormy', CloudLightning],
];
export function useWeather() {
  return useQuery({
    queryKey: ['weather', currentCity().name],
    staleTime: 30 * 60_000,
    retry: 0,
    queryFn: async () => {
      const c = currentCity();
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FIstanbul&forecast_days=1`);
      if (!r.ok) throw new Error('weather');
      const j = await r.json();
      const code = j.current.weather_code as number;
      const m = WMO.find(([codes]) => codes.includes(code)) ?? WMO[1];
      const temp = Math.round(j.current.temperature_2m as number);
      const rain = Math.round((j.daily.precipitation_probability_max?.[0] ?? 0) as number);
      const hi = Math.round(j.daily.temperature_2m_max[0] as number), lo = Math.round(j.daily.temperature_2m_min[0] as number);
      const wind = Math.round(j.current.wind_speed_10m as number);
      const tips: string[] = [];
      if (rain >= 50 || m[1] === 'Rainy') tips.push('Take an umbrella ☂');
      if (m[1] === 'Snowy') tips.push('Snow today, dress warm ❄');
      if (m[1] === 'Stormy') tips.push('Storm possible, be careful if you go out');
      if (temp <= 8) tips.push('Cold, a coat is a must');
      else if (temp <= 16) tips.push('Cool, a light jacket will do');
      else if (temp >= 29) tips.push('Hot, drink plenty of water');
      if (wind >= 30) tips.push('Strong wind');
      if (!tips.length) tips.push(m[1] === 'Clear' ? 'Nice weather, a short walk will do you good' : 'A good day to go out');
      return { city: c.name, temp, feels: Math.round(j.current.apparent_temperature as number), label: m[1], Icon: m[2], rain, hi, lo, wind, tip: tips.join(' · ') };
    },
  });
}

// only the iPhone app writes for the widgets: nobody else loads it (it carries the whole Turkish dictionary)
const PhoneWidget = platform === 'ios' ? lazy(() => import('../lib/phoneWidget').then((m) => ({ default: m.PhoneWidget }))) : null;

export function Shell() {
  return <EditModeProvider><ShellInner />{PhoneWidget && <Suspense fallback={null}><PhoneWidget /></Suspense>}</EditModeProvider>;
}
function ShellInner() {
  const profile = useProfile();
  applyDefs(profile.data?.ui_prefs?.defs);
  applyCalendar(profile.data?.ui_prefs?.calendar);
  useFreeformEngine();
  const calNav = NAV.find((n) => n.match === '/calendar'); if (calNav) calNav.to = `/calendar/${CAL.view}`;
  const look = profile.data?.ui_prefs?.look;
  useEffect(() => { applyLook(look); }, [JSON.stringify(look ?? {})]); // eslint-disable-line react-hooks/exhaustive-deps
  const nav = useNavigate();
  const loc = useLocation();
  useApplyBackground();
  useRecent();
  useLayoutEffect(() => { playPageTurn(); }, [loc.pathname]);
  const [deskNew, setDeskNew] = useState(false);
  const medalAva = useLookUrl('avatar');
  const ava = medalAva ? <img src={medalAva} alt="" /> : <Sign name="hikaye" size={34} />;
  return (
    <div className="cb-stage">
      <div className="cb-book">
        <aside className="cb-left">
          <GlassLayer />
          <div className="cr-who">
            <Link to="/settings#look" className="cr-medal" data-g="medal" aria-label="Your picture and background" title="Your picture and background">{ava}</Link>
            <Link to="/" className="marka no-i18n">SU’rreal</Link>
          </div>
          <div className="left-scroll scroller">
            <div className="left-in">
              <GlassLayer scroll />
              <DesktopNav />
              <QuickLinks />
              <SideTree />
              <button type="button" className="btn btn-sm cikis" onClick={() => supabase.auth.signOut().then(() => nav('/'))}><LogOut size={14} /><span className="lbl">Sign out</span></button>
            </div>
          </div>
          <div className="left-foot"><button type="button" className="btn btn-primary yaz" data-snd="open" onClick={() => setDeskNew(true)}><PencilLine size={17} /><span className="lbl">Write</span></button></div>
        </aside>
        <section className="cb-right">
          <div className="cb-scroll scroller">
            <div className="page-in">
              <GlassLayer scroll />
              <header className="cb-top">
                <Link to="/settings#look" className="cr-medal cr-medal-top" data-g="medal" aria-label="Your picture and background">{ava}</Link>
                <div className="utilbar"><OfflineBadge /><EditToggle /><QuickSearch /><NotificationBell /></div>
              </header>
              <div className="ed-dock"><EditBar /><FreeControls /></div>
              <div className="free-wrap">
                <main className="main"><ErrorBoundary key={loc.pathname} inline><Suspense fallback={<span className="cr-loading">Opening…</span>}><Outlet /></Suspense></ErrorBoundary><CanvasLayer /></main>
                <BoxOverlay />
              </div>
            </div>
          </div>
          <PageCorners />
        </section>
      </div>
      <Dock />
      <ContextMenuLayer />
      <NewTemplateHost />
      {deskNew && <CreateSheet onClose={() => setDeskNew(false)} />}
    </div>
  );
}

export function PageHead({ title, children, sub }: { title: ReactNode; children?: ReactNode; sub?: ReactNode }) {
  const { isaret } = bolumOf(useLocation().pathname);
  return (
    <div className="topbar">
      <h1><Sign name={isaret} size={40} className="h-sign" /><span className="h-ad">{title}{sub && <small className="h-sub">{sub}</small>}</span></h1>
      {children && <div className="row">{children}</div>}
    </div>
  );
}
