import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CornerUpLeft, KeyRound, LogIn, Mail, UserPlus } from 'lucide-react';
import { Field } from '../components/ui';
import { World } from '../su19/book';
import { useNight } from '../su19/night';
import { GlassLayer, Paint } from '../su19/parts';
import { monthKind, monthSeed } from '../su19/life';
import { picture } from '../su19/signs';
import { todayKey } from '../lib/dates';
import { LangToggle } from '../components/LangToggle';
import { errText, supabase } from '../lib/supabase';
import { isNative, WEB_URL } from '../lib/platform';

/** Email links (confirm, reset password) always open the website; inside the native app the page address is capacitor://. */
const siteUrl = () => (isNative ? WEB_URL : window.location.origin + import.meta.env.BASE_URL);

const MIX = [6, 5, 4, 5, 4, 5];
/** the first thing anyone sees: a dark room, one notebook, and this month's painting on its page */
function Door({ children }: { children: ReactNode }) {
  useNight(); const ym = todayKey().slice(0, 7), art = useMemo(() => picture(monthKind(ym), monthSeed(ym), 46, 420, 460, MIX), [ym]);
  return <div className="auth kapi"><World renk="atolye" open /><GlassLayer /><div className="kapi-t"><Paint strokes={art} w={420} h={460} fit="cover" grow clip={4} style={{ position: 'absolute', inset: 0 }} /></div><div className="kapi-s"><LangToggle /><span className="marka kapi-m">SU’rreal</span>{children}</div></div>;
}
export default function Login() {
  const [mode, setMode] = useState<'open' | 'in' | 'up' | 'forgot'>('open');
  const [agree, setAgree] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() + 'reset-password' });
        if (error) throw error;
        setMsg('If an account exists for this email, a link to choose a new password is on its way. Check your inbox (and spam).');
      } else if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
        if (!agree) throw new Error('Please accept the Terms of Use and Privacy Policy to create an account.');
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: siteUrl() } });
        if (error) throw error;
        if (!data.session) setMsg('Your account was created. Click the verification link sent to your email, then sign in.');
      }
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }

  return (
    <Door>
      {mode === 'open' ? <div className="kapi-y"><h1>Your life is a painting.</h1><p>Everything you do leaves a brushstroke. When the month ends, your work is ready.</p><div className="row"><button type="button" className="btn krom" onClick={() => setMode('up')}><BookOpen size={17} />Open the journal</button><button type="button" className="btn btn-glass" onClick={() => setMode('in')}><LogIn size={15} />I have an account</button></div></div> :
      <form className="glass panel kapi-f" onSubmit={submit}>
        <h2>{mode === 'in' ? 'Sign in to your journal' : mode === 'up' ? 'Create a new account' : 'Reset your password'}</h2>
        {mode === 'up' && <Field label="Your name"><input id="l-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="Su" /></Field>}
        <Field label="Email"><input id="l-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
        {mode !== 'forgot' && <Field label="Password"><input id="l-pass" className="input" type="password" required minLength={mode === 'up' ? 8 : 6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></Field>}
        {mode === 'in' && <button type="button" className="btn btn-ghost btn-sm login-forgot" onClick={() => { setMode('forgot'); setErr(''); setMsg(''); }}><KeyRound size={13} />Forgot password?</button>}
        {mode === 'up' && (
          <label className="login-agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I accept the <Link to="/terms">Terms of Use</Link> and the <Link to="/privacy">Privacy Policy</Link>.</span></label>
        )}
        {err && <div className="error">{err}</div>}
        {msg && <div className="card small">{msg}</div>}
        <button className="btn btn-primary" disabled={busy}>{mode === 'in' ? <LogIn size={15} /> : mode === 'up' ? <UserPlus size={15} /> : <Mail size={15} />}{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); setMsg(''); }}>
          {mode === 'in' ? <UserPlus size={13} /> : <LogIn size={13} />}{mode === 'in' ? 'Don’t have an account? Create one' : 'Already have an account? Sign in'}
        </button>
        <p className="small muted login-legal"><Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms of Use</Link></p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('open')}><CornerUpLeft size={13} />Back</button>
      </form>}
    </Door>
  );
}
