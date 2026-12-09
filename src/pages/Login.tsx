import { LOGO } from '../lib/paths';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { GoogleAuthProvider, isSignInWithEmailLink, signInWithEmailAndPassword, signInWithEmailLink, signInWithPopup } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { EMAIL_FOR_SIGN_IN, sendPasswordEmail, sendSignInEmail } from '../lib/api';
import { Field, friendlyError } from '../components/ui';

/** Seconds before another email can be sent: a second email cancels the link in the first. */
const RESEND_WAIT = 30;

function linkError(err: unknown, finishing = false): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/invalid-action-code' || code === 'auth/expired-action-code')
    return 'This sign-in link has expired or was already used. Enter your email and press “Email me a sign-in link” for a new one.';
  if (code === 'auth/invalid-email')
    return finishing ? "That isn't the email address the link was sent to. Check it and try again." : 'That email address is not valid.';
  if (code === 'auth/unauthorized-continue-uri' || code === 'auth/unauthorized-domain')
    return "This site can't send sign-in emails yet. Ask leadership to add it under Authorized domains in Firebase.";
  return friendlyError(err);
}

/** Removes the one-time code from the address bar, so a refresh does not try it again. */
const clearLinkFromUrl = () => window.history.replaceState(null, '', window.location.pathname);

export function LoginPage() {
  const openedLink = useRef(isSignInWithEmailLink(auth, window.location.href));
  const finishing = useRef(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState(() => localStorage.getItem(EMAIL_FOR_SIGN_IN) ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ kind: 'sent' | 'info'; text: ReactNode } | null>(null);
  // Opened the link in another browser or device: we don't know the email, so ask for it.
  const [confirming, setConfirming] = useState(() => openedLink.current && !localStorage.getItem(EMAIL_FOR_SIGN_IN));
  const [wait, setWait] = useState(0);
  const [sending, setSending] = useState<'link' | 'reset' | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    const saved = localStorage.getItem(EMAIL_FOR_SIGN_IN);
    if (openedLink.current && saved) void finishLink(saved);
    // Runs once, when the page opens from a sign-in link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function finishLink(address: string) {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    setError('');
    try {
      await signInWithEmailLink(auth, address.trim(), window.location.href);
      localStorage.removeItem(EMAIL_FOR_SIGN_IN);
      clearLinkFromUrl();
    } catch (err) {
      setError(linkError(err, true));
      // A wrong email can be corrected and tried again; a dead link cannot.
      if ((err as { code?: string })?.code === 'auth/invalid-email') setConfirming(true);
      else {
        clearLinkFromUrl();
        openedLink.current = false;
        setConfirming(false);
      }
      finishing.current = false;
      setBusy(false);
    }
  }

  function needEmail(action: string) {
    if (email.trim()) return false;
    setError('');
    setNotice({ kind: 'info', text: <>Type your email first, then press “{action}”.</> });
    emailInput.current?.focus();
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (confirming) return finishLink(email);
    setBusy(true);
    setError('');
    setNotice(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      localStorage.removeItem(EMAIL_FOR_SIGN_IN);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError('');
    setNotice(null);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      localStorage.removeItem(EMAIL_FOR_SIGN_IN);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  async function emailLink() {
    if (sending || needEmail('Email me a sign-in link')) return;
    setError('');
    setNotice(null);
    setSending('link');
    try {
      const sent = await sendSignInEmail(email, true);
      setWait(RESEND_WAIT);
      setNotice({
        kind: 'sent',
        text: sent === 'link'
          ? <>We've emailed a sign-in link to <b>{email.trim()}</b>. Open it and you're in — no password needed. Not there after a minute? Check spam. Only the newest link works.</>
          : <>We've emailed <b>{email.trim()}</b> a link to choose a password. Not there after a minute? Check spam. Only the newest link works.</>,
      });
    } catch (err) {
      setError(linkError(err));
    } finally {
      setSending(null);
    }
  }

  async function forgot() {
    if (sending || needEmail('Forgot password?')) return;
    setError('');
    setNotice(null);
    setSending('reset');
    try {
      await sendPasswordEmail(email);
      setWait(RESEND_WAIT);
      setNotice({
        kind: 'sent',
        text: <>If <b>{email.trim()}</b> has an account, a link to choose a new password is on its way. Check spam too. Only the newest link works, for one hour. Quicker: press “Email me a sign-in link” to skip the password.</>,
      });
    } catch (err) {
      setError(linkError(err));
    } finally {
      setSending(null);
    }
  }

  return (
    <div className="auth-wrap">
      <section className="auth-side">
        <div className="auth-logo">
          <img src={LOGO} alt="" style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,.25))' }} />
          <b style={{ fontSize: 18 }}>ElevateX</b>
        </div>
        <div>
          <h2>The internal home for every ElevateX volunteer.</h2>
          <p>Drives, fundraisers, events and meetings in one place, with the credits you earn tracked automatically.</p>
          <ul>
            <li>See what's coming up and request to join</li>
            <li>Get approved and see your assignment</li>
            <li>Earn credits every time you're marked present</li>
            <li>Build a verified record of your contribution</li>
          </ul>
        </div>
        <p className="small" style={{ opacity: 0.75 }}>© {new Date().getFullYear()} ElevateX · <a href="https://elevate-x.in" style={{ color: '#fff' }}>elevate-x.in</a></p>
      </section>
      <main className="auth-main">
        <form className="auth-box" onSubmit={submit}>
          <div className="auth-logo">
            <img src={LOGO} alt="ElevateX logo" />
            <div>
              <h1>Sign in</h1>
              <p className="muted small">ElevateX Volunteer Hub</p>
            </div>
          </div>
          {error && <div className="callout bad" role="alert">{error}</div>}
          {notice && <div className={notice.kind === 'info' ? 'callout info' : 'callout'} role="status">{notice.text}</div>}
          {confirming ? (
            <>
              <div className="callout info">You opened your sign-in link in a different browser or device. Confirm your email to finish signing in.</div>
              <Field label="Email">
                <input ref={emailInput} className="input" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Finish signing in'}</button>
            </>
          ) : openedLink.current && busy ? (
            <p className="muted" role="status">Signing you in…</p>
          ) : (
            <>
              <Field label="Email">
                <input ref={emailInput} className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Password">
                <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={wait > 0 || !!sending} onClick={forgot}>{sending === 'reset' ? 'Sending…' : 'Forgot password?'}</button>
              <div className="divider">or</div>
              <button type="button" className="btn btn-block" disabled={wait > 0 || !!sending} onClick={emailLink}>
                {sending === 'link' ? 'Sending…' : wait > 0 ? `Email sent · send again in ${wait}s` : 'Email me a sign-in link'}
              </button>
              <button type="button" className="btn btn-block" onClick={google}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-7.9z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>
                Continue with Google
              </button>
              <p className="muted small">
                No password, or forgot it? Press “Email me a sign-in link” and open the email: it signs you straight in.
                Accounts are created by the HR team and leadership. Google sign-in works if your Gmail address is the one you were registered with.
              </p>
            </>
          )}
          <a className="small" href="https://elevate-x.in" style={{ textAlign: 'center' }}>← Back to elevate-x.in</a>
        </form>
      </main>
    </div>
  );
}
