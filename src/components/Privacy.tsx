// Consent for anonymous usage statistics (Home card, asked once) + the two privacy switches in Settings → Account.
import { useState } from 'react';
import { BarChart3, Bug, Check, X } from 'lucide-react';
import { crashReportsOn, setCrashReports, setStats, statsChoice, telemetryAvailable } from '../lib/telemetry';

export function AnalyticsConsent() {
  const [choice, setChoice] = useState(statsChoice);
  if (!telemetryAvailable.stats || choice) return null;
  const pick = (on: boolean) => { setStats(on); setChoice(on ? 'yes' : 'no'); };
  return (
    <section className="glass panel consent">
      <div className="panel-head"><h2>Help improve SU'rreal</h2></div>
      <p className="small muted">Share anonymous usage statistics (which screens are used, never your words). You can change this any time in Settings → Account.</p>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => pick(true)}><Check size={14} />Allow</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => pick(false)}><X size={14} />No thanks</button>
      </div>
    </section>
  );
}

export function PrivacySwitches() {
  const [crash, setCrash] = useState(crashReportsOn);
  const [stats, setSt] = useState(statsChoice() === 'yes');
  if (!telemetryAvailable.crash && !telemetryAvailable.stats) return null;
  return (
    <div className="acct-privacy">
      {telemetryAvailable.crash && (
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={crash} onChange={(e) => { setCrashReports(e.target.checked); setCrash(e.target.checked); }} />
          <Bug size={14} />Send crash reports (no personal data)
        </label>
      )}
      {telemetryAvailable.stats && (
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={stats} onChange={(e) => { setStats(e.target.checked); setSt(e.target.checked); }} />
          <BarChart3 size={14} />Share anonymous usage statistics
        </label>
      )}
    </div>
  );
}
