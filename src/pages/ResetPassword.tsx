// Opened from the "reset your password" email: choose a new password (Supabase sends the user here signed in for recovery).
import { useState, type FormEvent } from 'react';
import { Check, KeyRound } from 'lucide-react';
import { Field } from '../components/ui';
import { errText, supabase } from '../lib/supabase';

export default function ResetPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr('');
    if (pw.length < 8) return setErr('Use at least 8 characters.');
    if (pw !== pw2) return setErr('The two passwords are not the same.');
    setBusy(true);
    try { const { error } = await supabase.auth.updateUser({ password: pw }); if (error) throw error; setOk(true); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  return (
    <div className="auth">
      <div className="cr-login">
        <form className="glass box" onSubmit={submit}>
          <span className="script">Choose a new password</span>
          {ok ? (
            <>
              <p className="muted" style={{ textAlign: 'center' }}>Your password was changed ✦</p>
              <button type="button" className="btn btn-primary" onClick={onDone}><Check size={15} />Open my journal</button>
            </>
          ) : (
            <>
              <Field label="New password"><input className="input" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
              <Field label="Repeat new password"><input className="input" type="password" required minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
              {err && <div className="error">{err}</div>}
              <button className="btn btn-primary" disabled={busy}><KeyRound size={15} />{busy ? 'Please wait…' : 'Save new password'}</button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
