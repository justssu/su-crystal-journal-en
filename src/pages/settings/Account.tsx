// Account: email, change password, sign out, and permanently delete the account (App Store / Google Play requirement).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, KeyRound, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { Field, useToast } from '../../components/ui';
import { errText, supabase } from '../../lib/supabase';
import { clearLocalData } from '../../lib/data';
import { PrivacySwitches } from '../../components/Privacy';

export function AccountDanger() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? '')); }, []);

  async function changePassword() {
    if (pw.length < 8) return toast.fail(new Error('Use at least 8 characters.'));
    setPwBusy(true);
    try { const { error } = await supabase.auth.updateUser({ password: pw }); if (error) throw error; setPw(''); toast.ok('Password changed ✦'); }
    catch (x) { toast.fail(x); } finally { setPwBusy(false); }
  }
  async function signOut() { await supabase.auth.signOut(); await clearLocalData(); }
  async function deleteAccount() {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
      if (error || !data?.ok) throw new Error(data?.error ?? errText(error));
      await clearLocalData();
      await supabase.auth.signOut({ scope: 'local' });
      location.replace(import.meta.env.BASE_URL);
    } catch (x) { toast.fail(x); setBusy(false); }
  }

  return (
    <section className="glass panel acct" id="account">
      <div className="panel-head"><h2>Account</h2><span className="small muted"><ShieldCheck size={13} /> Only you can see your journal</span></div>
      <div className="acct-grid">
        <Field label="Email"><input className="input" value={email} readOnly aria-readonly="true" /></Field>
        <div className="acct-pw">
          <Field label="New password"><input className="input" type="password" value={pw} minLength={8} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" /></Field>
          <button type="button" className="btn btn-glass" disabled={!pw || pwBusy} onClick={changePassword}><KeyRound size={15} />{pwBusy ? 'Saving…' : 'Change password'}</button>
        </div>
      </div>
      <div className="row acct-links">
        <button type="button" className="btn btn-glass btn-sm" onClick={signOut}><LogOut size={14} />Sign out</button>
        <Link className="small" to="/privacy">Privacy Policy</Link>
        <Link className="small" to="/terms">Terms of Use</Link>
      </div>
      <PrivacySwitches />

      <div className="acct-danger">
        <b><AlertTriangle size={15} /> Delete my account</b>
        <p className="small">This permanently erases your account, every journal page, task, project, contact, uploaded file and backup. It cannot be undone. If you want a copy first, use Backups or My Data below.</p>
        {!ask ? (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setAsk(true)}><Trash2 size={14} />Delete my account…</button>
        ) : (
          <div className="acct-confirm">
            <Field label="Type DELETE to confirm"><input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" aria-label="Type DELETE to confirm" /></Field>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-danger btn-sm" disabled={typed.trim() !== 'DELETE' || busy} onClick={deleteAccount}><Trash2 size={14} />{busy ? 'Deleting everything…' : 'Delete forever'}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setAsk(false); setTyped(''); }}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
